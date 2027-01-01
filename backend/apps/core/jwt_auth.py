"""JWT access/refresh cookies for Console dashboard sessions."""

from __future__ import annotations

import json
import logging
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import uuid4

import jwt
from django.conf import settings
from django.http import HttpRequest, HttpResponse

ACCESS_COOKIE = "storebox_access"
REFRESH_COOKIE = "storebox_refresh"
SESSION_COOKIE = "storebox-session"
# path=/ so Next proxy/middleware sees refresh on /dashboard and can rotate
# access after restart or TTL expiry (path=/api/auth is invisible there).
REFRESH_COOKIE_PATH = "/"
ACCESS_TTL_MINUTES = 30
REFRESH_TTL_DAYS = 30
SESSION_TTL_DAYS = 30
_DENY_PREFIX = "storebox:jwt:deny:"
# Clear legacy path-scoped refresh cookies from older builds too.
_REFRESH_CLEAR_PATHS = (
    "/",
    "/api/auth",
    "/api/auth/",
    "/api/auth/refresh",
    "/api/auth/refresh/",
)

logger = logging.getLogger(__name__)


def _secret() -> str:
    return settings.SECRET_KEY


def create_access_token(*, user_id: int, store_id: int | None = None, session_version: int = 0) -> str:
    now = datetime.now(timezone.utc)
    payload: dict[str, Any] = {
        "user_id": user_id,
        "type": "access",
        "iat": now,
        "exp": now + timedelta(minutes=ACCESS_TTL_MINUTES),
    }
    if store_id is not None:
        payload["store_id"] = int(store_id)
    if session_version:
        payload["sv"] = session_version
    return jwt.encode(payload, _secret(), algorithm="HS256")


def create_refresh_token(*, user_id: int, store_id: int | None = None, session_version: int = 0) -> str:
    now = datetime.now(timezone.utc)
    payload: dict[str, Any] = {
        "user_id": user_id,
        "type": "refresh",
        "jti": str(uuid4()),
        "iat": now,
        "exp": now + timedelta(days=REFRESH_TTL_DAYS),
    }
    if store_id is not None:
        payload["store_id"] = int(store_id)
    if session_version:
        payload["sv"] = session_version
    return jwt.encode(payload, _secret(), algorithm="HS256")


def decode_token(token: str, *, expected_type: str) -> dict[str, Any]:
    try:
        payload = jwt.decode(token, _secret(), algorithms=["HS256"])
    except jwt.PyJWTError as exc:
        raise ValueError("invalid token") from exc
    if payload.get("type") != expected_type:
        raise ValueError("invalid token type")
    return payload


def is_refresh_revoked(jti: str) -> bool:
    if not jti:
        return True
    try:
        from .redis_client import get_redis

        return bool(get_redis().exists(f"{_DENY_PREFIX}{jti}"))
    except Exception:
        # Fail-closed: treat as revoked when Redis is down (safer than accepting
        # logged-out / rotated refresh tokens during an outage).
        logger.warning("jwt_denylist_check_failed", exc_info=True)
        return True


def revoke_refresh_jti(jti: str, *, ttl_seconds: int | None = None) -> None:
    if not jti:
        return
    ttl = ttl_seconds if ttl_seconds is not None else REFRESH_TTL_DAYS * 24 * 60 * 60
    if ttl <= 0:
        return
    try:
        from .redis_client import get_redis

        get_redis().setex(f"{_DENY_PREFIX}{jti}", int(ttl), "1")
    except Exception:
        logger.warning("jwt_denylist_revoke_failed", exc_info=True)


def revoke_refresh_token(token: str) -> None:
    if not token:
        return
    try:
        payload = decode_token(token, expected_type="refresh")
    except ValueError:
        return
    jti = str(payload.get("jti") or "")
    exp = payload.get("exp")
    ttl: int | None = None
    if isinstance(exp, (int, float)):
        ttl = int(exp - datetime.now(timezone.utc).timestamp())
    revoke_refresh_jti(jti, ttl_seconds=ttl)


def _cookie_secure() -> bool:
    return not getattr(settings, "DEBUG", False)


def set_auth_cookies(response: HttpResponse, *, access: str, refresh: str) -> None:
    secure = _cookie_secure()
    response.set_cookie(
        ACCESS_COOKIE,
        access,
        max_age=ACCESS_TTL_MINUTES * 60,
        httponly=True,
        samesite="Lax",
        secure=secure,
        path="/",
    )
    refresh_kwargs = {
        "max_age": REFRESH_TTL_DAYS * 24 * 60 * 60,
        "httponly": True,
        "samesite": "Lax",
        "secure": secure,
    }
    response.set_cookie(
        REFRESH_COOKIE,
        refresh,
        path=REFRESH_COOKIE_PATH,
        **refresh_kwargs,
    )
    # Drop legacy path so browsers do not keep a stale /api/auth copy.
    if REFRESH_COOKIE_PATH != "/api/auth":
        response.set_cookie(
            REFRESH_COOKIE,
            "",
            max_age=0,
            expires="Thu, 01 Jan 1970 00:00:00 GMT",
            httponly=True,
            samesite="Lax",
            secure=secure,
            path="/api/auth",
        )


def set_session_cookie(response: HttpResponse, session: dict[str, Any]) -> None:
    """Companion gate cookie (NOT httpOnly) — UX only, not a trust boundary."""
    from urllib.parse import quote

    secure = _cookie_secure()
    raw = json.dumps(session, separators=(",", ":"), ensure_ascii=False)
    # Match frontend serializeAuthSession (encodeURIComponent).
    value = quote(raw, safe="")
    response.set_cookie(
        SESSION_COOKIE,
        value,
        max_age=SESSION_TTL_DAYS * 24 * 60 * 60,
        httponly=False,
        samesite="Lax",
        secure=secure,
        path="/",
    )


def clear_auth_cookies(response: HttpResponse) -> None:
    secure = _cookie_secure()
    expired = {
        "value": "",
        "max_age": 0,
        "expires": "Thu, 01 Jan 1970 00:00:00 GMT",
        "samesite": "Lax",
        "secure": secure,
    }
    response.set_cookie(ACCESS_COOKIE, path="/", httponly=True, **expired)
    for path in _REFRESH_CLEAR_PATHS:
        response.set_cookie(REFRESH_COOKIE, path=path, httponly=True, **expired)
    response.set_cookie(SESSION_COOKIE, path="/", httponly=False, **expired)


def extract_access_token(request: HttpRequest) -> str | None:
    cookie = request.COOKIES.get(ACCESS_COOKIE)
    if cookie:
        return cookie
    auth = request.headers.get("Authorization", "")
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    return None
