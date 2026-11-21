"""Forgot-password phone OTP — reset only after OTP + one-time reset token."""

from __future__ import annotations

import hashlib
import hmac
import logging
import secrets
from typing import Any

from django.conf import settings
from .exceptions import ClientError
from .models import User
from .otp_delivery import deliver_otp, generate_otp_code
from .otp_limits import (
    DEV_AUTO_OTP,
    OTP_TTL_SEC,
    OTP_VERIFY_MAX,
    assert_send_allowed,
    is_otp_dev,
    otp_cooldown_sec,
    phone_log_ref,
    record_send,
)
from .phones import normalize_uz_phone, uz_local_digits
from .redis_client import get_redis
from .services import invalidate_user_read_cache

logger = logging.getLogger(__name__)

PURPOSE = "reset"
RESET_TOKEN_TTL_SEC = 600


def _secret() -> bytes:
    return settings.SECRET_KEY.encode()


def _hash_code(phone_e164: str, code: str) -> str:
    return hmac.new(
        _secret(),
        f"{PURPOSE}:{phone_e164}:{code}".encode(),
        hashlib.sha256,
    ).hexdigest()


def _otp_key(phone_e164: str) -> str:
    return f"storebox:reset:otp:{phone_e164}"


def _attempts_key(phone_e164: str) -> str:
    return f"storebox:reset:otp:attempts:{phone_e164}"


def _cooldown_key(phone_e164: str) -> str:
    return f"storebox:reset:otp:cd:{phone_e164}"


def _reset_token_key(token: str) -> str:
    return f"storebox:reset:token:{token}"


def mask_phone(phone_e164: str) -> str:
    local = uz_local_digits(phone_e164)
    if len(local) < 4:
        return "+998•••"
    return f"+998•••{local[-4:]}"


def _neutral_ok(phone_e164: str) -> dict[str, Any]:
    """Same shape whether or not the account exists (anti-enumeration)."""
    return {
        "ok": True,
        "phone_masked": mask_phone(phone_e164),
        "expires_in": OTP_TTL_SEC,
    }


def request_password_reset(*, phone: str, client_ip: str = "") -> dict[str, Any]:
    phone_e164 = normalize_uz_phone(phone)
    r = get_redis()
    cd_key = _cooldown_key(phone_e164)
    if r.exists(cd_key):
        raise ClientError("OTP_COOLDOWN", "Wait before requesting another code", 429)

    # Budget applies even when the account is unknown (anti-enumeration / anti-probe).
    assert_send_allowed(purpose=PURPOSE, phone_e164=phone_e164, client_ip=client_ip)

    user_exists = User.objects.filter(phone=phone_e164).exists()
    # Always set cooldown so probing empty numbers cannot spam cheaply.
    r.setex(cd_key, otp_cooldown_sec(), "1")

    if not user_exists:
        record_send(purpose=PURPOSE, phone_e164=phone_e164, client_ip=client_ip)
        logger.info("password_reset_skip_unknown phone_ref=%s", phone_log_ref(phone_e164))
        return _neutral_ok(phone_e164)

    code = generate_otp_code()
    pipe = r.pipeline()
    pipe.setex(_otp_key(phone_e164), OTP_TTL_SEC, _hash_code(phone_e164, code))
    pipe.delete(_attempts_key(phone_e164))
    pipe.execute()

    try:
        delivery = deliver_otp(
            purpose=PURPOSE,
            phone_e164=phone_e164,
            code=code,
            client_ip=client_ip,
        )
    except ClientError:
        r.delete(_otp_key(phone_e164), _attempts_key(phone_e164), cd_key)
        raise

    logger.info("password_reset_otp_issued phone_ref=%s", phone_log_ref(phone_e164))
    out = _neutral_ok(phone_e164)
    if delivery.get("dev_code"):
        out["dev_code"] = delivery["dev_code"]
        out["auto_accept"] = True
    return out


def verify_password_reset_otp(*, phone: str, code: str) -> dict[str, Any]:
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
    if not expected:
        raise ClientError("OTP_EXPIRED", "Code expired. Request a new one.", 400)

    ok = hmac.compare_digest(expected, _hash_code(phone_e164, code_clean))
    if not ok and is_otp_dev() and code_clean == DEV_AUTO_OTP:
        from .sms_usms import usms_configured

        if not usms_configured():
            ok = True
    if not ok:
        r.incr(attempts_key)
        r.expire(attempts_key, OTP_TTL_SEC)
        raise ClientError("INVALID_OTP", "Invalid confirmation code", 400)

    if not User.objects.filter(phone=phone_e164).exists():
        r.delete(_otp_key(phone_e164), attempts_key)
        raise ClientError("OTP_EXPIRED", "Code expired. Request a new one.", 400)

    token = secrets.token_urlsafe(32)
    pipe = r.pipeline()
    pipe.setex(_reset_token_key(token), RESET_TOKEN_TTL_SEC, phone_e164)
    pipe.delete(_otp_key(phone_e164), attempts_key)
    pipe.execute()

    return {"ok": True, "reset_token": token, "expires_in": RESET_TOKEN_TTL_SEC}


def reset_password_with_token(*, reset_token: str, new_password: str) -> dict[str, Any]:
    token = (reset_token or "").strip()
    nxt = (new_password or "").strip()
    if not token:
        raise ClientError("INVALID_TOKEN", "Reset session expired. Start again.", 400)
    if len(nxt) < 8:
        raise ClientError("WEAK_PASSWORD", "Password must be at least 8 characters", 400)

    r = get_redis()
    key = _reset_token_key(token)
    phone_e164 = r.get(key)
    if not phone_e164:
        raise ClientError("INVALID_TOKEN", "Reset session expired. Start again.", 400)

    user = User.objects.filter(phone=phone_e164).first()
    if user is None:
        r.delete(key)
        raise ClientError("INVALID_TOKEN", "Reset session expired. Start again.", 400)

    user.set_password(nxt)
    user.save(update_fields=["password"])
    invalidate_user_read_cache(user.id)
    r.delete(key, _cooldown_key(phone_e164))
    logger.info("password_reset_done phone_ref=%s", phone_log_ref(phone_e164))
    return {"ok": True}
