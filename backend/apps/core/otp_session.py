"""OTP sessions bound to purpose + subject + account + device (TTL, single-use)."""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
import secrets
import time
from typing import Any

from django.conf import settings

from .exceptions import ClientError
from .otp_limits import DEV_AUTO_OTP, OTP_TTL_SEC, OTP_VERIFY_MAX, is_otp_dev
from .redis_client import get_redis

logger = logging.getLogger(__name__)

_CONSUMED_MARKER_TTL_SEC = 600


def _secret() -> bytes:
    return settings.SECRET_KEY.encode()


def account_key_user(user_id: int) -> str:
    return f"user:{int(user_id)}"


def account_key_register_pending(phone_e164: str) -> str:
    return f"reg_pending:{phone_e164}"


def account_key_store_customer(store_id: int, customer_id: int) -> str:
    return f"customer:{int(store_id)}:{int(customer_id)}"


def _hash_code(
    *,
    purpose: str,
    subject: str,
    account_key: str,
    device_fp: str,
    code: str,
) -> str:
    msg = f"{purpose}|{subject}|{account_key}|{device_fp}|{code}".encode("utf-8")
    return hmac.new(_secret(), msg, hashlib.sha256).hexdigest()


def _active_key(*, purpose: str, subject: str, account_key: str) -> str:
    return f"storebox:otp:v1:active:{purpose}:{subject}:{account_key}"


def _body_key(session_id: str) -> str:
    return f"storebox:otp:v1:body:{session_id}"


def _attempts_key(session_id: str) -> str:
    return f"storebox:otp:v1:att:{session_id}"


def _consumed_key(session_id: str) -> str:
    return f"storebox:otp:v1:used:{session_id}"


def issue_otp_session(
    *,
    purpose: str,
    subject: str,
    account_key: str,
    device_fp: str,
    code: str,
    ttl_sec: int = OTP_TTL_SEC,
) -> dict[str, Any]:
    """Bind a fresh code to account + device; prior code for the same triple is revoked."""
    device = (device_fp or "").strip()
    if not device:
        raise ClientError("DEVICE_REQUIRED", "Device id required", 400)

    r = get_redis()
    active = _active_key(purpose=purpose, subject=subject, account_key=account_key)
    prev_session = r.get(active)
    session_id = secrets.token_urlsafe(18)
    issued_at = int(time.time())
    body = {
        "purpose": purpose,
        "subject": subject,
        "account_key": account_key,
        "device_fp": device,
        "issued_at": issued_at,
        "code_hmac": _hash_code(
            purpose=purpose,
            subject=subject,
            account_key=account_key,
            device_fp=device,
            code=code,
        ),
    }
    pipe = r.pipeline()
    if prev_session:
        pipe.delete(_body_key(prev_session), _attempts_key(prev_session))
    pipe.setex(_body_key(session_id), ttl_sec, json.dumps(body))
    pipe.setex(active, ttl_sec, session_id)
    pipe.delete(_attempts_key(session_id))
    pipe.execute()
    logger.info(
        "otp_session_issued purpose=%s account=%s device=%s",
        purpose,
        account_key.split(":")[0],
        device[:8],
    )
    return {"session_id": session_id, "expires_in": ttl_sec, "issued_at": issued_at}


def _dev_code_accept(code_clean: str) -> bool:
    if not is_otp_dev():
        return False
    from .sms_usms import usms_configured

    return code_clean == DEV_AUTO_OTP and not usms_configured()


def verify_otp_session(
    *,
    purpose: str,
    subject: str,
    account_key: str,
    device_fp: str,
    code: str,
    consume: bool = True,
) -> dict[str, Any]:
    """Validate code for the same device + account; delete session on success (single-use)."""
    device = (device_fp or "").strip()
    if not device:
        raise ClientError("DEVICE_REQUIRED", "Device id required", 400)

    code_clean = "".join(ch for ch in (code or "") if ch.isdigit())
    if len(code_clean) != 6:
        raise ClientError("INVALID_OTP", "Enter the 6-digit code", 400)

    r = get_redis()
    active = _active_key(purpose=purpose, subject=subject, account_key=account_key)
    session_id = r.get(active)
    if not session_id:
        raise ClientError("OTP_EXPIRED", "Code expired. Request a new one.", 400)
    if r.exists(_consumed_key(session_id)):
        raise ClientError("OTP_ALREADY_USED", "This code was already used.", 400)

    attempts_key = _attempts_key(session_id)
    attempts = int(r.get(attempts_key) or 0)
    if attempts >= OTP_VERIFY_MAX:
        raise ClientError("OTP_LOCKED", "Too many attempts. Request a new code.", 429)

    raw_body = r.get(_body_key(session_id))
    if not raw_body:
        raise ClientError("OTP_EXPIRED", "Code expired. Request a new one.", 400)
    try:
        body = json.loads(raw_body)
    except json.JSONDecodeError:
        raise ClientError("OTP_EXPIRED", "Code expired. Request a new one.", 400)

    if body.get("purpose") != purpose or body.get("subject") != subject:
        raise ClientError("OTP_EXPIRED", "Code expired. Request a new one.", 400)
    if body.get("account_key") != account_key:
        raise ClientError("OTP_SESSION_MISMATCH", "Confirmation session mismatch", 400)

    bound_device = str(body.get("device_fp") or "")
    if bound_device != device:
        raise ClientError(
            "OTP_DEVICE_MISMATCH",
            "This code was sent to another device. Open the same browser or app.",
            403,
        )

    expected = str(body.get("code_hmac") or "")
    ok = hmac.compare_digest(
        expected,
        _hash_code(
            purpose=purpose,
            subject=subject,
            account_key=account_key,
            device_fp=device,
            code=code_clean,
        ),
    )
    if not ok and _dev_code_accept(code_clean):
        ok = True

    if not ok:
        r.incr(attempts_key)
        r.expire(attempts_key, OTP_TTL_SEC)
        raise ClientError("INVALID_OTP", "Invalid confirmation code", 400)

    if consume:
        pipe = r.pipeline()
        pipe.setex(_consumed_key(session_id), _CONSUMED_MARKER_TTL_SEC, "1")
        pipe.delete(active, _body_key(session_id), attempts_key)
        pipe.execute()

    return {
        "session_id": session_id,
        "issued_at": int(body.get("issued_at") or 0),
        "consumed": consume,
    }


def revoke_otp_session(*, purpose: str, subject: str, account_key: str) -> None:
    r = get_redis()
    active = _active_key(purpose=purpose, subject=subject, account_key=account_key)
    session_id = r.get(active)
    pipe = r.pipeline()
    pipe.delete(active)
    if session_id:
        pipe.delete(_body_key(session_id), _attempts_key(session_id))
    pipe.execute()