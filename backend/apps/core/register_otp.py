"""Registration phone OTP — account is created only after successful verify."""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
import secrets
from typing import Any

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.db import IntegrityError

from .exceptions import ClientError
from .models import User
from .phones import normalize_uz_phone, uz_local_digits
from .redis_client import get_redis
from .services import register_user

logger = logging.getLogger(__name__)

PURPOSE = "register"
OTP_TTL_SEC = 300
OTP_SEND_COOLDOWN_SEC = 45
OTP_SEND_COOLDOWN_DEV_SEC = 5
OTP_VERIFY_MAX = 5
PENDING_TTL_SEC = 600
# No SMS provider yet — fixed code in development; UI still shows OTP step.
DEV_AUTO_OTP = "000000"


def _secret() -> bytes:
    return settings.SECRET_KEY.encode()


def _hash_code(phone_e164: str, code: str) -> str:
    return hmac.new(
        _secret(),
        f"{PURPOSE}:{phone_e164}:{code}".encode(),
        hashlib.sha256,
    ).hexdigest()


def _pending_key(phone_e164: str) -> str:
    return f"storebox:reg:pending:{phone_e164}"


def _otp_key(phone_e164: str) -> str:
    return f"storebox:reg:otp:{phone_e164}"


def _attempts_key(phone_e164: str) -> str:
    return f"storebox:reg:otp:attempts:{phone_e164}"


def _cooldown_key(phone_e164: str) -> str:
    return f"storebox:reg:otp:cd:{phone_e164}"


def mask_phone(phone_e164: str) -> str:
    local = uz_local_digits(phone_e164)
    if len(local) < 4:
        return "+998•••"
    return f"+998•••{local[-4:]}"


def _phone_log_ref(phone_e164: str) -> str:
    """Opaque short ref for logs — never log E.164 or last-4."""
    digest = hashlib.sha256(phone_e164.encode("utf-8")).hexdigest()
    return digest[:12]


def _is_dev() -> bool:
    """Dev OTP shortcuts — never when ENVIRONMENT=production."""
    if getattr(settings, "ENVIRONMENT", "") == "production":
        return False
    return bool(getattr(settings, "DEBUG", False))


def _cooldown_sec() -> int:
    return OTP_SEND_COOLDOWN_DEV_SEC if _is_dev() else OTP_SEND_COOLDOWN_SEC


def start_registration(
    *,
    first_name: str,
    last_name: str,
    phone: str,
    password: str,
    store_name: str | None = None,
    locale: str | None = None,
) -> dict[str, Any]:
    if len(password) < 8:
        raise ClientError("WEAK_PASSWORD", "Password must be at least 8 characters", 400)

    phone_e164 = normalize_uz_phone(phone)
    first = (first_name or "").strip()
    if not first:
        raise ClientError("INVALID_NAME", "First name is required", 400)
    last = (last_name or "").strip()
    name = (store_name or "").strip() or first

    if User.objects.filter(phone=phone_e164).exists():
        raise ClientError("PHONE_TAKEN", "An account with this phone already exists", 409)

    r = get_redis()
    cd_key = _cooldown_key(phone_e164)
    if r.exists(cd_key):
        raise ClientError("OTP_COOLDOWN", "Wait before requesting another code", 429)

    # SMS later: until then use a stable auto-OTP in development.
    code = DEV_AUTO_OTP if _is_dev() else f"{secrets.randbelow(1_000_000):06d}"
    pending = {
        "first_name": first,
        "last_name": last,
        "phone": phone_e164,
        "password_hash": make_password(password),
        "store_name": name,
        "locale": locale or "en",
    }
    pipe = r.pipeline()
    pipe.setex(_pending_key(phone_e164), PENDING_TTL_SEC, json.dumps(pending))
    pipe.setex(_otp_key(phone_e164), OTP_TTL_SEC, _hash_code(phone_e164, code))
    pipe.delete(_attempts_key(phone_e164))
    pipe.setex(cd_key, _cooldown_sec(), "1")
    pipe.execute()

    logger.info("register_otp_issued phone_ref=%s", _phone_log_ref(phone_e164))

    out: dict[str, Any] = {
        "ok": True,
        "phone_masked": mask_phone(phone_e164),
        "expires_in": OTP_TTL_SEC,
    }
    if _is_dev():
        out["dev_code"] = code
        out["auto_accept"] = True
    return out


def resend_registration_otp(*, phone: str) -> dict[str, Any]:
    phone_e164 = normalize_uz_phone(phone)
    r = get_redis()
    raw = r.get(_pending_key(phone_e164))
    if not raw:
        raise ClientError("REGISTRATION_EXPIRED", "Registration session expired. Start again.", 400)

    cd_key = _cooldown_key(phone_e164)
    if r.exists(cd_key):
        raise ClientError("OTP_COOLDOWN", "Wait before requesting another code", 429)

    code = DEV_AUTO_OTP if _is_dev() else f"{secrets.randbelow(1_000_000):06d}"
    pipe = r.pipeline()
    pipe.setex(_otp_key(phone_e164), OTP_TTL_SEC, _hash_code(phone_e164, code))
    pipe.delete(_attempts_key(phone_e164))
    pipe.setex(cd_key, _cooldown_sec(), "1")
    # Refresh pending TTL while user is still verifying.
    pipe.expire(_pending_key(phone_e164), PENDING_TTL_SEC)
    pipe.execute()

    logger.info("register_otp_resent phone_ref=%s", _phone_log_ref(phone_e164))

    out: dict[str, Any] = {
        "ok": True,
        "phone_masked": mask_phone(phone_e164),
        "expires_in": OTP_TTL_SEC,
    }
    if _is_dev():
        out["dev_code"] = code
        out["auto_accept"] = True
    return out


def verify_registration(*, phone: str, code: str) -> tuple:
    phone_e164 = normalize_uz_phone(phone)
    code_clean = "".join(ch for ch in (code or "") if ch.isdigit())
    if len(code_clean) != 6:
        raise ClientError("INVALID_OTP", "Enter the 6-digit code", 400)

    r = get_redis()
    attempts_key = _attempts_key(phone_e164)
    attempts = int(r.get(attempts_key) or 0)
    if attempts >= OTP_VERIFY_MAX:
        raise ClientError("OTP_LOCKED", "Too many attempts. Request a new code.", 429)

    expected = r.get(_otp_key(phone_e164))
    pending_raw = r.get(_pending_key(phone_e164))
    if not expected or not pending_raw:
        raise ClientError("REGISTRATION_EXPIRED", "Registration session expired. Start again.", 400)

    ok = hmac.compare_digest(expected, _hash_code(phone_e164, code_clean))
    # No SMS yet: in development also accept the stable auto-OTP.
    if not ok and _is_dev() and code_clean == DEV_AUTO_OTP:
        ok = True
    if not ok:
        r.incr(attempts_key)
        r.expire(attempts_key, OTP_TTL_SEC)
        raise ClientError("INVALID_OTP", "Invalid confirmation code", 400)

    try:
        pending = json.loads(pending_raw)
    except json.JSONDecodeError as exc:
        raise ClientError("REGISTRATION_EXPIRED", "Registration session expired. Start again.", 400) from exc

    if User.objects.filter(phone=phone_e164).exists():
        r.delete(_pending_key(phone_e164), _otp_key(phone_e164), attempts_key)
        raise ClientError("PHONE_TAKEN", "An account with this phone already exists", 409)

    try:
        result = register_user(
            first_name=str(pending.get("first_name") or ""),
            last_name=str(pending.get("last_name") or ""),
            phone=phone_e164,
            password="",  # unused — we pass password_hash
            store_name=str(pending.get("store_name") or "") or None,
            locale=str(pending.get("locale") or "en"),
            password_hash=str(pending.get("password_hash") or ""),
            phone_verified=True,
        )
    except IntegrityError as exc:
        # Race: another request created the same unique phone.
        r.delete(_pending_key(phone_e164), _otp_key(phone_e164), attempts_key)
        raise ClientError(
            "PHONE_TAKEN",
            "An account with this phone already exists",
            409,
        ) from exc

    r.delete(_pending_key(phone_e164), _otp_key(phone_e164), attempts_key, _cooldown_key(phone_e164))
    return result
