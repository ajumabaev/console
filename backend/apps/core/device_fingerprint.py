"""Client device id for OTP binding (header required in production)."""

from __future__ import annotations

import hashlib
import re

from django.conf import settings
from django.http import HttpRequest

from .exceptions import ClientError

DEVICE_HEADER = "X-Storebox-Device"
_CLIENT_DEVICE_RE = re.compile(r"^[A-Za-z0-9_-]{8,128}$")


def _is_production() -> bool:
    return getattr(settings, "ENVIRONMENT", "") == "production"


def _client_ip(request: HttpRequest) -> str:
    forwarded = (request.META.get("HTTP_X_FORWARDED_FOR") or "").strip()
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    return str(request.META.get("REMOTE_ADDR") or "")[:64]


def device_fp_from_request(request: HttpRequest) -> str:
    """Stable device id from `X-Storebox-Device` (required in production)."""
    raw = (request.headers.get(DEVICE_HEADER) or "").strip()
    if raw and _CLIENT_DEVICE_RE.fullmatch(raw):
        return raw
    if _is_production():
        raise ClientError(
            "DEVICE_REQUIRED",
            "Update the app and try again",
            400,
        )
    ua = (request.META.get("HTTP_USER_AGENT") or "")[:240]
    ip = _client_ip(request)
    digest = hashlib.sha256(f"{ip}\n{ua}".encode("utf-8")).hexdigest()
    return f"fp:{digest[:40]}"


def device_fp_from_value(value: str | None) -> str:
    raw = (value or "").strip()
    if raw and _CLIENT_DEVICE_RE.fullmatch(raw):
        return raw
    if raw:
        digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()
        return f"fp:{digest[:40]}"
    return ""