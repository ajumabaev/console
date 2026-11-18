"""Soft Telegram Mini App initData validation (per-store bot token)."""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
import time
from typing import Any
from urllib.parse import parse_qsl

from django.conf import settings

logger = logging.getLogger(__name__)


def parse_telegram_webapp_init_data(init_data: str, bot_token: str) -> dict[str, Any] | None:
    """Validate WebApp initData with store bot token. Returns user dict or None on soft fail."""
    raw = (init_data or "").strip()
    token = (bot_token or "").strip()
    if not raw or not token:
        return None

    parsed = dict(parse_qsl(raw, keep_blank_values=True))
    received_hash = parsed.pop("hash", "")
    if not received_hash:
        logger.info("telegram_init_data_missing_hash")
        return None

    data_check_string = "\n".join(f"{k}={v}" for k, v in sorted(parsed.items()))
    secret_key = hmac.new(b"WebAppData", token.encode("utf-8"), hashlib.sha256).digest()
    expected_hash = hmac.new(secret_key, data_check_string.encode("utf-8"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected_hash, received_hash):
        logger.info("telegram_init_data_hmac_mismatch")
        return None

    try:
        auth_date = int(parsed.get("auth_date") or "0")
    except (TypeError, ValueError):
        logger.info("telegram_init_data_bad_auth_date")
        return None

    ttl = int(getattr(settings, "TELEGRAM_INIT_DATA_TTL_SECONDS", 86400))
    if not auth_date or abs(int(time.time()) - auth_date) > ttl:
        logger.info("telegram_init_data_expired")
        return None

    try:
        user_data = json.loads(parsed.get("user") or "{}")
    except json.JSONDecodeError:
        logger.info("telegram_init_data_bad_user_json")
        return None

    if not user_data.get("id"):
        logger.info("telegram_init_data_missing_user_id")
        return None

    return user_data
