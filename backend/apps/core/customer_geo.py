"""Resolve coarse client location from HTTP headers (Cloudflare v1)."""

from __future__ import annotations

import ipaddress

from django.http import HttpRequest


def _is_public_ip(ip: str) -> bool:
    cleaned = (ip or "").strip()
    if not cleaned:
        return False
    try:
        addr = ipaddress.ip_address(cleaned)
    except ValueError:
        return False
    return not (
        addr.is_private
        or addr.is_loopback
        or addr.is_link_local
        or addr.is_reserved
        or addr.is_multicast
    )


def location_from_http_request(request: HttpRequest) -> str:
    """
    v1: Cloudflare `CF-IPCity` + `CF-IPCountry` → `City, CC` (max 128 chars).
    Private / unknown IP → empty string.
    """
    meta = request.META
    forwarded = (meta.get("HTTP_X_FORWARDED_FOR") or "").strip()
    ip = forwarded.split(",")[0].strip() if forwarded else str(meta.get("REMOTE_ADDR") or "").strip()
    if not _is_public_ip(ip):
        return ""

    city = str(meta.get("HTTP_CF_IPCITY") or meta.get("CF-IPCity") or "").strip()
    country = str(meta.get("HTTP_CF_IPCOUNTRY") or meta.get("CF-IPCountry") or "").strip()
    if city and country:
        return f"{city}, {country}"[:128]
    if country:
        return country[:128]
    if city:
        return city[:128]
    return ""