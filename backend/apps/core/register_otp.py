"""Registration phone OTP — account is created only after successful verify."""

from __future__ import annotations

import json
import logging
from typing import Any

from django.contrib.auth.hashers import make_password
from django.db import IntegrityError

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
)
from .otp_session import account_key_register_pending, issue_otp_session, revoke_otp_session, verify_otp_session
from .phones import normalize_uz_phone, uz_local_digits
from .redis_client import get_redis
from .services import register_user

logger = logging.getLogger(__name__)

PURPOSE = "register"
PENDING_TTL_SEC = 600


def _pending_key(phone_e164: str) -> str:
    return f"storebox:reg:pending:{phone_e164}"


def _cooldown_key(phone_e164: str) -> str:
    return f"storebox:reg:otp:cd:{phone_e164}"


def _pending_device_fp(pending_raw: str) -> str:
    try:
        data = json.loads(pending_raw)
    except json.JSONDecodeError:
        return ""
    return str(data.get("device_fp") or "").strip()


def _assert_registration_device(pending_raw: str | None, device_fp: str) -> None:
    device = (device_fp or "").strip()
    if not pending_raw:
        return
    bound = _pending_device_fp(pending_raw)
    if bound and device and bound != device:
        raise ClientError(
            "REGISTRATION_DEVICE_MISMATCH",
            "Continue registration in the same browser where you started",
            403,
        )


def mask_phone(phone_e164: str) -> str:
    local = uz_local_digits(phone_e164)
    if len(local) < 4:
        return "+998•••"
    return f"+998•••{local[-4:]}"


def start_registration(
    *,
    first_name: str,
    last_name: str,
    phone: str,
    password: str,
    store_name: str | None = None,
    locale: str | None = None,
    client_ip: str = "",
    device_fp: str = "",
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

    device = (device_fp or "").strip()
    if not device:
        raise ClientError("DEVICE_REQUIRED", "Device id required", 400)

    r = get_redis()
    cd_key = _cooldown_key(phone_e164)
    if r.exists(cd_key):
        raise ClientError("OTP_COOLDOWN", "Wait before requesting another code", 429)

    assert_send_allowed(purpose=PURPOSE, phone_e164=phone_e164, client_ip=client_ip)
    assert_hidden_send_cooldown(purpose=PURPOSE, subject=phone_e164, device_fp=device)

    existing_pending = r.get(_pending_key(phone_e164))
    _assert_registration_device(existing_pending, device)

    code = generate_otp_code()
    pending = {
        "first_name": first,
        "last_name": last,
        "phone": phone_e164,
        "password_hash": make_password(password),
        "store_name": name,
        "locale": locale or "en",
        "device_fp": device,
    }
    account_key = account_key_register_pending(phone_e164)
    pipe = r.pipeline()
    pipe.setex(_pending_key(phone_e164), PENDING_TTL_SEC, json.dumps(pending))
    pipe.setex(cd_key, otp_cooldown_sec(), "1")
    pipe.execute()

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
        record_hidden_send_cooldown(purpose=PURPOSE, subject=phone_e164, device_fp=device)
    except ClientError:
        r.delete(_pending_key(phone_e164), cd_key)
        revoke_otp_session(purpose=PURPOSE, subject=phone_e164, account_key=account_key)
        raise

    logger.info("register_otp_issued phone_ref=%s", phone_log_ref(phone_e164))

    out: dict[str, Any] = {
        "ok": True,
        "phone_masked": mask_phone(phone_e164),
        "expires_in": OTP_TTL_SEC,
    }
    if delivery.get("dev_code"):
        out["dev_code"] = delivery["dev_code"]
        out["auto_accept"] = True
    return out


def resend_registration_otp(*, phone: str, client_ip: str = "", device_fp: str = "") -> dict[str, Any]:
    phone_e164 = normalize_uz_phone(phone)
    r = get_redis()
    device = (device_fp or "").strip()
    if not device:
        raise ClientError("DEVICE_REQUIRED", "Device id required", 400)

    raw = r.get(_pending_key(phone_e164))
    if not raw:
        raise ClientError("REGISTRATION_EXPIRED", "Registration session expired. Start again.", 400)
    _assert_registration_device(raw, device)

    cd_key = _cooldown_key(phone_e164)
    if r.exists(cd_key):
        raise ClientError("OTP_COOLDOWN", "Wait before requesting another code", 429)

    assert_hidden_send_cooldown(purpose=PURPOSE, subject=phone_e164, device_fp=device)

    code = generate_otp_code()
    account_key = account_key_register_pending(phone_e164)
    pipe = r.pipeline()
    pipe.setex(cd_key, otp_cooldown_sec(), "1")
    pipe.expire(_pending_key(phone_e164), PENDING_TTL_SEC)
    pipe.execute()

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
        record_hidden_send_cooldown(purpose=PURPOSE, subject=phone_e164, device_fp=device)
    except ClientError:
        r.delete(cd_key)
        revoke_otp_session(purpose=PURPOSE, subject=phone_e164, account_key=account_key)
        raise

    logger.info("register_otp_resent phone_ref=%s", phone_log_ref(phone_e164))

    out: dict[str, Any] = {
        "ok": True,
        "phone_masked": mask_phone(phone_e164),
        "expires_in": OTP_TTL_SEC,
    }
    if delivery.get("dev_code"):
        out["dev_code"] = delivery["dev_code"]
        out["auto_accept"] = True
    return out


def verify_registration(*, phone: str, code: str, device_fp: str = "") -> tuple:
    phone_e164 = normalize_uz_phone(phone)
    account_key = account_key_register_pending(phone_e164)

    r = get_redis()
    device = (device_fp or "").strip()
    if not device:
        raise ClientError("DEVICE_REQUIRED", "Device id required", 400)

    pending_raw = r.get(_pending_key(phone_e164))
    if not pending_raw:
        raise ClientError("REGISTRATION_EXPIRED", "Registration session expired. Start again.", 400)
    _assert_registration_device(pending_raw, device)

    verify_otp_session(
        purpose=PURPOSE,
        subject=phone_e164,
        account_key=account_key,
        device_fp=device,
        code=code,
        consume=True,
    )

    try:
        pending = json.loads(pending_raw)
    except json.JSONDecodeError as exc:
        raise ClientError("REGISTRATION_EXPIRED", "Registration session expired. Start again.", 400) from exc

    if User.objects.filter(phone=phone_e164).exists():
        r.delete(_pending_key(phone_e164))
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
        r.delete(_pending_key(phone_e164))
        raise ClientError(
            "PHONE_TAKEN",
            "An account with this phone already exists",
            409,
        ) from exc

    r.delete(_pending_key(phone_e164), _cooldown_key(phone_e164))
    return result
