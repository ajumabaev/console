"""Forgot-password phone OTP — reset only after OTP + one-time reset token."""

from __future__ import annotations

import json
import logging
import secrets
from typing import Any

from .exceptions import ClientError
from .models import User
from .otp_delivery import deliver_otp, generate_otp_code
from .otp_limits import (
    OTP_TTL_SEC,
    assert_hidden_send_cooldown,
    assert_send_allowed,
    otp_cooldown_sec,
    phone_log_ref,
    record_hidden_send_cooldown,
    record_send,
)
from .otp_session import account_key_user, issue_otp_session, revoke_otp_session, verify_otp_session
from .phones import normalize_uz_phone, uz_local_digits
from .redis_client import get_redis
from .services import invalidate_user_read_cache

logger = logging.getLogger(__name__)

PURPOSE = "reset"
RESET_TOKEN_TTL_SEC = 600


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


def request_password_reset(*, phone: str, client_ip: str = "", device_fp: str = "") -> dict[str, Any]:
    phone_e164 = normalize_uz_phone(phone)
    device = (device_fp or "").strip()
    if not device:
        raise ClientError("DEVICE_REQUIRED", "Device id required", 400)

    r = get_redis()
    cd_key = _cooldown_key(phone_e164)
    if r.exists(cd_key):
        raise ClientError("OTP_COOLDOWN", "Wait before requesting another code", 429)

    # Budget applies even when the account is unknown (anti-enumeration / anti-probe).
    assert_send_allowed(purpose=PURPOSE, phone_e164=phone_e164, client_ip=client_ip)
    assert_hidden_send_cooldown(purpose=PURPOSE, subject=phone_e164, device_fp=device)

    user = User.objects.filter(phone=phone_e164).only("id").first()
    # Always set cooldown so probing empty numbers cannot spam cheaply.
    r.setex(cd_key, otp_cooldown_sec(), "1")
    record_hidden_send_cooldown(purpose=PURPOSE, subject=phone_e164, device_fp=device)

    if user is None:
        record_send(purpose=PURPOSE, phone_e164=phone_e164, client_ip=client_ip)
        logger.info("password_reset_skip_unknown phone_ref=%s", phone_log_ref(phone_e164))
        return _neutral_ok(phone_e164)

    account_key = account_key_user(user.id)
    code = generate_otp_code()

    try:
        delivery = deliver_otp(
            purpose=PURPOSE,
            phone_e164=phone_e164,
            code=code,
            client_ip=client_ip,
        )
        issue_otp_session(
            purpose=PURPOSE,
            subject=phone_e164,
            account_key=account_key,
            device_fp=device,
            code=code,
        )
    except ClientError:
        r.delete(cd_key)
        revoke_otp_session(purpose=PURPOSE, subject=phone_e164, account_key=account_key)
        raise

    logger.info("password_reset_otp_issued phone_ref=%s", phone_log_ref(phone_e164))
    out = _neutral_ok(phone_e164)
    if delivery.get("dev_code"):
        out["dev_code"] = delivery["dev_code"]
        out["auto_accept"] = True
    return out


def verify_password_reset_otp(*, phone: str, code: str, device_fp: str = "") -> dict[str, Any]:
    phone_e164 = normalize_uz_phone(phone)
    device = (device_fp or "").strip()
    if not device:
        raise ClientError("DEVICE_REQUIRED", "Device id required", 400)

    user = User.objects.filter(phone=phone_e164).only("id").first()
    if user is None:
        raise ClientError("OTP_EXPIRED", "Code expired. Request a new one.", 400)

    account_key = account_key_user(user.id)
    verify_otp_session(
        purpose=PURPOSE,
        subject=phone_e164,
        account_key=account_key,
        device_fp=device,
        code=code,
        consume=True,
    )

    r = get_redis()
    token = secrets.token_urlsafe(32)
    payload = json.dumps({"phone": phone_e164, "device_fp": device})
    r.setex(_reset_token_key(token), RESET_TOKEN_TTL_SEC, payload)

    return {"ok": True, "reset_token": token, "expires_in": RESET_TOKEN_TTL_SEC}


def reset_password_with_token(
    *,
    reset_token: str,
    new_password: str,
    device_fp: str = "",
) -> dict[str, Any]:
    token = (reset_token or "").strip()
    nxt = (new_password or "").strip()
    if not token:
        raise ClientError("INVALID_TOKEN", "Reset session expired. Start again.", 400)
    if len(nxt) < 8:
        raise ClientError("WEAK_PASSWORD", "Password must be at least 8 characters", 400)

    device = (device_fp or "").strip()
    if not device:
        raise ClientError("DEVICE_REQUIRED", "Device id required", 400)

    r = get_redis()
    key = _reset_token_key(token)
    raw = r.get(key)
    if not raw:
        raise ClientError("INVALID_TOKEN", "Reset session expired. Start again.", 400)

    phone_e164 = ""
    token_device = ""
    if raw.startswith("{"):
        try:
            parsed = json.loads(raw)
            phone_e164 = normalize_uz_phone(str(parsed.get("phone") or ""))
            token_device = str(parsed.get("device_fp") or "").strip()
        except (json.JSONDecodeError, ClientError):
            r.delete(key)
            raise ClientError("INVALID_TOKEN", "Reset session expired. Start again.", 400)
    else:
        phone_e164 = normalize_uz_phone(str(raw))
        token_device = ""

    if token_device and token_device != device:
        raise ClientError(
            "RESET_DEVICE_MISMATCH",
            "Complete password reset in the same browser where you confirmed the code",
            403,
        )

    user = User.objects.filter(phone=phone_e164).first()
    if user is None:
        r.delete(key)
        raise ClientError("INVALID_TOKEN", "Reset session expired. Start again.", 400)

    if user.is_partner:
        raise ClientError("CREDENTIALS_MANAGED", "Your login and password are managed by StarPay", 403)
    user.set_password(nxt)
    user.save(update_fields=["password"])
    invalidate_user_read_cache(user.id)
    r.delete(key, _cooldown_key(phone_e164))
    logger.info("password_reset_done phone_ref=%s", phone_log_ref(phone_e164))
    return {"ok": True}
