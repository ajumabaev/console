"""IANA timezone helpers for reporting and display."""

from __future__ import annotations

from typing import TYPE_CHECKING
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.conf import settings

if TYPE_CHECKING:
    from django.http import HttpRequest

LANGUAGE_REGION_TIMEZONES = {
    "uz": "Asia/Tashkent",
    "uz-uz": "Asia/Tashkent",
    "ru": "Europe/Moscow",
    "ru-ru": "Europe/Moscow",
}


def is_valid_iana_timezone(name: str) -> bool:
    if not name or not name.strip():
        return False
    try:
        ZoneInfo(name.strip())
    except ZoneInfoNotFoundError:
        return False
    return True


def get_user_timezone_name(user) -> str:
    if getattr(user, "is_authenticated", False):
        tz_name = (getattr(user, "timezone", None) or "").strip()
        if tz_name and is_valid_iana_timezone(tz_name):
            return tz_name
    return ""


def resolve_timezone_header(meta: dict) -> str | None:
    for key in ("HTTP_SEC_CH_TIMEZONE", "HTTP_X_TIMEZONE", "HTTP_TIMEZONE"):
        value = (meta.get(key) or "").strip()
        if is_valid_iana_timezone(value):
            return value
    return None


def resolve_accept_language_timezone(header: str) -> str | None:
    if not header:
        return None
    for part in header.split(","):
        token = part.split(";")[0].strip().lower()
        if not token:
            continue
        if token in LANGUAGE_REGION_TIMEZONES:
            return LANGUAGE_REGION_TIMEZONES[token]
        primary = token.split("-")[0]
        if primary in LANGUAGE_REGION_TIMEZONES:
            return LANGUAGE_REGION_TIMEZONES[primary]
    return None


def resolve_reporting_timezone_name(
    request: HttpRequest | None,
    *,
    query_timezone: str | None = None,
    user=None,
) -> str:
    """
    Resolve IANA zone for dashboard aggregates (priority):
    query ?timezone= → header → authenticated user.profile → Django TIME_ZONE.
    """
    q = (query_timezone or "").strip()
    if q and is_valid_iana_timezone(q):
        return q

    meta = getattr(request, "META", None) or {}
    header_tz = resolve_timezone_header(meta)
    if header_tz:
        return header_tz

    if user is None and request is not None:
        user = getattr(request, "user", None)
    user_tz = get_user_timezone_name(user)
    if user_tz:
        return user_tz

    fallback = (getattr(settings, "TIME_ZONE", None) or "UTC").strip()
    if is_valid_iana_timezone(fallback):
        return fallback
    return "UTC"


def resolve_reporting_timezone(
    request: HttpRequest | None = None,
    *,
    query_timezone: str | None = None,
    user=None,
) -> ZoneInfo:
    name = resolve_reporting_timezone_name(
        request, query_timezone=query_timezone, user=user
    )
    try:
        return ZoneInfo(name)
    except ZoneInfoNotFoundError:
        return ZoneInfo("UTC")