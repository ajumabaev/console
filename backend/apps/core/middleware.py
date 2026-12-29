import logging

from django.conf import settings
from django.core.exceptions import DisallowedHost, PermissionDenied, SuspiciousOperation
from django.http import HttpRequest, JsonResponse
from django.http.request import split_domain_port, validate_host

from .jwt_auth import decode_token, extract_access_token
from .rate_limit import allow_request

logger = logging.getLogger(__name__)


def _api_json(code: str, detail: str, status: int) -> JsonResponse:
    return JsonResponse({"detail": detail, "code": code}, status=status)


def _invalid_api_host_response() -> JsonResponse:
    return _api_json(
        "INVALID_HOST",
        "Public host is not allowed. Set PUBLIC_ORIGIN in .env to your public URL and restart.",
        400,
    )


def client_ip(request: HttpRequest) -> str:
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if forwarded:
        return forwarded.split(",")[0].strip() or "unknown"
    return request.META.get("REMOTE_ADDR", "") or "unknown"


class EnsureHostMiddleware:
    """Fill blank Host / drop empty X-Forwarded-Host."""

    def __init__(self, get_response):
        self.get_response = get_response
        origin = getattr(settings, "PUBLIC_ORIGIN", "") or ""
        host = ""
        try:
            from urllib.parse import urlparse

            host = (urlparse(origin).netloc or "").strip()
        except Exception:
            host = ""
        self.fallback_host = host or "localhost"

    def __call__(self, request):
        forwarded = request.META.get("HTTP_X_FORWARDED_HOST")
        if forwarded is not None and not str(forwarded).strip():
            request.META.pop("HTTP_X_FORWARDED_HOST", None)
        host = (request.META.get("HTTP_HOST") or "").strip()
        if not host:
            request.META["HTTP_HOST"] = self.fallback_host
        return self.get_response(request)


class ApiStripTrailingSlashMiddleware:
    """Normalize /api/* to NO trailing slash."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        path = request.path_info
        if path.startswith("/api/") and path != "/api/" and path.endswith("/"):
            request.path_info = path.rstrip("/") or "/api"
        return self.get_response(request)


class ApiJsonErrorMiddleware:
    """Return JSON (never HTML debug pages) for failures under /api/."""

    def __init__(self, get_response):
        self.get_response = get_response

    def _reject_invalid_api_host(self, request) -> JsonResponse | None:
        if not request.path.startswith("/api/"):
            return None
        if request.path.startswith("/api/health"):
            return None
        raw_host = request.META.get("HTTP_HOST", "")
        if not raw_host:
            return None
        domain, _port = split_domain_port(raw_host)
        if domain and not validate_host(domain, settings.ALLOWED_HOSTS):
            return _invalid_api_host_response()
        return None

    def __call__(self, request):
        invalid_host = self._reject_invalid_api_host(request)
        if invalid_host is not None:
            return invalid_host

        try:
            response = self.get_response(request)
        except DisallowedHost:
            if request.path.startswith("/api/"):
                return _invalid_api_host_response()
            raise
        except PermissionDenied:
            if request.path.startswith("/api/"):
                return _api_json("FORBIDDEN", "Forbidden", 403)
            raise
        except SuspiciousOperation as exc:
            if request.path.startswith("/api/"):
                logger.warning("api_suspicious_operation", exc_info=exc)
                return _api_json("BAD_REQUEST", "Bad request", 400)
            raise

        if request.path.startswith("/api/"):
            content_type = response.get("Content-Type", "")
            # Allow intentional HTML attachments (e.g. invoice receipts); still
            # rewrite accidental Django HTML error pages on API routes.
            disposition = (response.get("Content-Disposition") or "").lower()
            if content_type.startswith("text/html") and "attachment" not in disposition:
                status = response.status_code
                if status == 404:
                    return _api_json("NOT_FOUND", "Not found", 404)
                if status >= 500:
                    return _api_json("INTERNAL_ERROR", "Something went wrong", status)
                return _api_json("BAD_REQUEST", "Bad request", status)
        return response


class ApiRateLimitMiddleware:
    """Redis-backed rate limits — auth fail-closed; reads fail-open on Redis outage."""

    LIMITS = {
        "auth": (30, 60),
        "money": (60, 60),
        "mutation": (300, 60),
        "read": (2000, 60),
        "default": (1200, 60),
    }

    FAIL_CLOSED_BUCKETS = frozenset({"auth", "money", "mutation"})

    SKIP_PREFIXES = ("/api/health", "/api/webhooks", "/api/ops/events")

    def __init__(self, get_response):
        self.get_response = get_response

    def _bucket_name(self, path: str, method: str) -> str:
        p = path.lower().rstrip("/")
        if p.endswith("/health"):
            return ""
        if p.startswith("/api/auth"):
            return "auth"
        money_markers = ("/checkout", "/orders", "/payments", "/cart")
        if method in {"POST", "PUT", "PATCH", "DELETE"}:
            if any(m in p for m in money_markers):
                return "money"
            return "mutation"
        if method == "GET":
            return "read"
        return "default"

    def _rate_key(self, request: HttpRequest, bucket_name: str) -> str:
        ip = client_ip(request)
        if bucket_name in {"money", "mutation", "auth"}:
            token = extract_access_token(request)
            if token:
                try:
                    payload = decode_token(token, expected_type="access")
                    user_id = payload.get("user_id")
                    if user_id:
                        return f"{bucket_name}:u:{user_id}"
                except ValueError:
                    pass
        return f"{bucket_name}:ip:{ip}"

    def __call__(self, request):
        if not request.path.startswith("/api/"):
            return self.get_response(request)
        if any(request.path.rstrip("/").startswith(prefix.rstrip("/")) for prefix in self.SKIP_PREFIXES):
            return self.get_response(request)

        bucket_name = self._bucket_name(request.path, request.method.upper())
        if not bucket_name:
            return self.get_response(request)

        max_requests, window_seconds = self.LIMITS.get(bucket_name, self.LIMITS["default"])
        key = self._rate_key(request, bucket_name)
        fail_closed = bucket_name in self.FAIL_CLOSED_BUCKETS
        if not allow_request(
            key=key,
            max_requests=max_requests,
            window_seconds=window_seconds,
            fail_closed=fail_closed,
        ):
            return _api_json("RATE_LIMITED", "Too many requests", 429)
        return self.get_response(request)
