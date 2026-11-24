"""Shared OTP send budgets — protect USMS balance from spam."""

from __future__ import annotations

import hashlib

from django.conf import settings

from .exceptions import ClientError
from .redis_client import get_redis

# Plan defaults
OTP_TTL_SEC = 300
OTP_SEND_COOLDOWN_SEC = 60
OTP_SEND_COOLDOWN_DEV_SEC = 5
# Extra per-device+subject throttle (same OTP_COOLDOWN response — anti SMS spam).
OTP_HIDDEN_SEND_COOLDOWN_SEC = 60
OTP_HIDDEN_SEND_COOLDOWN_DEV_SEC = 5
OTP_VERIFY_MAX = 5
OTP_PHONE_SENDS_PER_DAY = 5
OTP_IP_SENDS_PER_HOUR = 10
DEV_AUTO_OTP = "000000"


def is_otp_dev() -> bool:
    """Dev OTP shortcuts — never when ENVIRONMENT=production."""
    if getattr(settings, "ENVIRONMENT", "") == "production":
        return False
    return bool(getattr(settings, "DEBUG", False))


def otp_cooldown_sec() -> int:
    return OTP_SEND_COOLDOWN_DEV_SEC if is_otp_dev() else OTP_SEND_COOLDOWN_SEC


def otp_hidden_cooldown_sec() -> int:
    return OTP_HIDDEN_SEND_COOLDOWN_DEV_SEC if is_otp_dev() else OTP_HIDDEN_SEND_COOLDOWN_SEC


def _hidden_send_key(*, purpose: str, subject: str, device_fp: str) -> str:
    digest = hashlib.sha256(f"{purpose}:{subject}:{device_fp}".encode("utf-8")).hexdigest()
    return f"storebox:otp:hd:{digest[:32]}"


def assert_hidden_send_cooldown(*, purpose: str, subject: str, device_fp: str) -> None:
    """Silent throttle before issuing another code (device + recipient)."""
    device = (device_fp or "").strip()
    if not device:
        return
    r = get_redis()
    if r.exists(_hidden_send_key(purpose=purpose, subject=subject, device_fp=device)):
        raise ClientError("OTP_COOLDOWN", "Wait before requesting another code", 429)


def record_hidden_send_cooldown(*, purpose: str, subject: str, device_fp: str) -> None:
    device = (device_fp or "").strip()
    if not device:
        return
    r = get_redis()
    r.setex(
        _hidden_send_key(purpose=purpose, subject=subject, device_fp=device),
        otp_hidden_cooldown_sec(),
        "1",
    )


def phone_log_ref(phone_e164: str) -> str:
    digest = hashlib.sha256(phone_e164.encode("utf-8")).hexdigest()
    return digest[:12]


def _day_key(purpose: str, phone_e164: str) -> str:
    return f"storebox:otp:day:{purpose}:{phone_e164}"


def _ip_key(ip: str) -> str:
    return f"storebox:otp:ip:{(ip or 'unknown').strip()[:64]}"


def assert_send_allowed(*, purpose: str, phone_e164: str, client_ip: str = "") -> None:
    """Raise OTP_COOLDOWN / OTP_RATE_LIMIT before issuing a new code."""
    r = get_redis()
    day = _day_key(purpose, phone_e164)
    day_n = int(r.get(day) or 0)
    if day_n >= OTP_PHONE_SENDS_PER_DAY:
        raise ClientError("OTP_RATE_LIMIT", "Too many codes for this number today", 429)

    ip = (client_ip or "").strip()
    if ip:
        ip_n = int(r.get(_ip_key(ip)) or 0)
        if ip_n >= OTP_IP_SENDS_PER_HOUR:
            raise ClientError("OTP_RATE_LIMIT", "Too many code requests. Try later.", 429)


def record_send(*, purpose: str, phone_e164: str, client_ip: str = "") -> None:
    """Increment daily/IP counters after a successful issue (SMS or dev auto)."""
    r = get_redis()
    pipe = r.pipeline()
    day = _day_key(purpose, phone_e164)
    pipe.incr(day)
    pipe.expire(day, 86400)
    ip = (client_ip or "").strip()
    if ip:
        ik = _ip_key(ip)
        pipe.incr(ik)
        pipe.expire(ik, 3600)
    pipe.execute()
