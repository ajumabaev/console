"""Issue OTP codes and deliver via USMS (or dev auto-code)."""

from __future__ import annotations

import logging
import secrets
from typing import Any

from django.conf import settings

from .exceptions import ClientError
from .otp_limits import (
    DEV_AUTO_OTP,
    assert_send_allowed,
    is_otp_dev,
    phone_log_ref,
    record_send,
)
from .sms_usms import send_otp_sms, usms_configured

logger = logging.getLogger(__name__)


def generate_otp_code() -> str:
    if is_otp_dev() and not usms_configured():
        return DEV_AUTO_OTP
    return f"{secrets.randbelow(1_000_000):06d}"


def deliver_otp(
    *,
    purpose: str,
    phone_e164: str,
    code: str,
    client_ip: str = "",
) -> dict[str, Any]:
    """Enforce budgets and send SMS when configured.

    Production requires USMS. Non-prod without USMS keeps auto-OTP (no charge).
    """
    assert_send_allowed(purpose=purpose, phone_e164=phone_e164, client_ip=client_ip)

    configured = usms_configured()
    production = getattr(settings, "ENVIRONMENT", "") == "production"

    if production and not configured:
        logger.error("usms_required_in_production purpose=%s", purpose)
        raise ClientError("SMS_NOT_CONFIGURED", "SMS delivery is not configured", 503)

    if configured:
        ok = send_otp_sms(phone_e164=phone_e164, code=code)
        if not ok:
            logger.error(
                "usms_deliver_failed purpose=%s phone_ref=%s",
                purpose,
                phone_log_ref(phone_e164),
            )
            raise ClientError("SMS_SEND_FAILED", "Could not send the code. Try again later.", 502)
    else:
        logger.info(
            "otp_dev_auto purpose=%s phone_ref=%s",
            purpose,
            phone_log_ref(phone_e164),
        )

    record_send(purpose=purpose, phone_e164=phone_e164, client_ip=client_ip)

    meta: dict[str, Any] = {"delivered": configured}
    if is_otp_dev() and not configured:
        meta["dev_code"] = code
        meta["auto_accept"] = True
    return meta
