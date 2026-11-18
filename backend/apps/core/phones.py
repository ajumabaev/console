"""Uzbekistan telephone helpers — store E.164 ``+998XXXXXXXXX``."""

from __future__ import annotations

from .exceptions import ClientError

UZ_PREFIX = "998"
LOCAL_LENGTH = 9


def _digits(value: str) -> str:
    return "".join(ch for ch in value if ch.isdigit())


def uz_local_digits(phone: str | None) -> str:
    raw = (phone or "").strip()
    if not raw:
        return ""
    digits = _digits(raw)
    if digits.startswith(UZ_PREFIX) and ("+" in raw or len(digits) > LOCAL_LENGTH):
        digits = digits[len(UZ_PREFIX) :]
    if len(digits) > LOCAL_LENGTH:
        digits = digits[-LOCAL_LENGTH:]
    return digits


def normalize_uz_phone(phone: str | None) -> str:
    """Canonical E.164 for storage/uniqueness: ``+998901234567``."""
    raw = (phone or "").strip()
    if not raw:
        return ""
    local = uz_local_digits(raw)
    if len(local) != LOCAL_LENGTH:
        raise ClientError("INVALID_PHONE", "Enter a complete Uzbekistan number", 400)
    return f"+{UZ_PREFIX}{local}"
