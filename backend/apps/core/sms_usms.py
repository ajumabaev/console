"""USMS SMS gateway — OTP delivery only (no Telegram/Push cascade)."""

from __future__ import annotations

import logging
from typing import Any

import httpx
from django.conf import settings

logger = logging.getLogger(__name__)

_DEFAULT_BASE = "https://usms.uz/api/v1"
_TIMEOUT = httpx.Timeout(15.0, connect=5.0)


def usms_configured() -> bool:
    return bool(
        (getattr(settings, "USMS_LOGIN", "") or "").strip()
        and (getattr(settings, "USMS_SECRET", "") or "").strip()
        and (getattr(settings, "USMS_FROM", "") or "").strip()
        and int(getattr(settings, "USMS_TEMPLATE_ID", 0) or 0) > 0
    )


def _base_url() -> str:
    return (getattr(settings, "USMS_BASE_URL", "") or _DEFAULT_BASE).rstrip("/")


def _auth_header() -> str:
    login = (getattr(settings, "USMS_LOGIN", "") or "").strip()
    secret = (getattr(settings, "USMS_SECRET", "") or "").strip()
    return f"Bearer {login}:{secret}"


def phone_digits_uz(phone_e164: str) -> str:
    """USMS wants international digits without '+', e.g. 998901234567."""
    return "".join(ch for ch in (phone_e164 or "") if ch.isdigit())


def send_otp_sms(*, phone_e164: str, code: str) -> bool:
    """Send one OTP SMS via approved template. No automatic retry (avoid double charge).

    Returns True only when USMS accepts the message. Never logs phone or code.
    """
    if not usms_configured():
        logger.warning("usms_not_configured")
        return False

    digits = phone_digits_uz(phone_e164)
    if len(digits) < 12:
        logger.warning("usms_invalid_phone_digits")
        return False

    code_clean = "".join(ch for ch in (code or "") if ch.isdigit())
    if len(code_clean) != 6:
        logger.warning("usms_invalid_otp_length")
        return False

    payload: dict[str, Any] = {
        "phone": digits,
        "from": (getattr(settings, "USMS_FROM", "") or "").strip(),
        "template_id": int(getattr(settings, "USMS_TEMPLATE_ID", 0) or 0),
        "params": {"code": code_clean},
    }
    url = f"{_base_url()}/send"
    try:
        with httpx.Client(timeout=_TIMEOUT) as client:
            response = client.post(
                url,
                headers={
                    "Authorization": _auth_header(),
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                },
                json=payload,
            )
    except httpx.TimeoutException:
        logger.error("usms_send_timeout")
        return False
    except httpx.HTTPError:
        logger.exception("usms_send_http_error")
        return False

    if response.status_code >= 400:
        logger.error(
            "usms_send_rejected status=%s body=%s",
            response.status_code,
            (response.text or "")[:200],
        )
        return False

    try:
        data = response.json()
    except ValueError:
        logger.error("usms_send_bad_json status=%s", response.status_code)
        return False

    status = str((data or {}).get("status") or "").lower()
    msg_id = (data or {}).get("id")
    logger.info("usms_send_ok status=%s id=%s", status or "unknown", msg_id)
    # Accept any 2xx JSON; treat explicit failure statuses as reject if present.
    if status in {"failed", "error", "rejected"}:
        return False
    return True
