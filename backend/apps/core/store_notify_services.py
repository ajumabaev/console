"""Store notify Telegram username settings and verification."""

from __future__ import annotations

import logging
from typing import Any

from django.db import transaction

from . import telegram_client
from .crypto import decrypt_text
from .exceptions import ClientError
from .models import Store, StoreBot

logger = logging.getLogger(__name__)


def _normalize_username(value: str) -> str:
    return (value or "").strip().lstrip("@")


def update_store_notify_telegram(store: Store, *, notify_telegram: str, user_id: int) -> dict[str, Any]:
    username = _normalize_username(notify_telegram)
    with transaction.atomic():
        locked = Store.objects.select_for_update().get(pk=store.pk)
        locked.notify_telegram = username[:64]
        locked.save(update_fields=["notify_telegram", "updated_at"])

    from .services import invalidate_user_read_cache

    invalidate_user_read_cache(user_id)
    return {"notify_telegram": locked.notify_telegram or "", "verified": False}


def verify_store_notify_telegram(store: Store, *, notify_telegram: str) -> dict[str, Any]:
    username = _normalize_username(notify_telegram)
    if not username:
        raise ClientError(
            "NOTIFY_USERNAME_REQUIRED",
            "Notify Telegram username is required",
            422,
        )

    bot = getattr(store, "bot", None)
    if bot is None:
        bot = StoreBot.objects.filter(store_id=store.id).first()
    if bot is None or not bot.token_encrypted:
        raise ClientError(
            "TELEGRAM_VERIFY_FAILED",
            "Store bot token is not configured",
            400,
        )

    token = decrypt_text(bot.token_encrypted)
    if not token:
        raise ClientError(
            "TELEGRAM_VERIFY_FAILED",
            "Unable to decrypt bot token",
            400,
        )

    chat_id = f"@{username}"
    try:
        chat = telegram_client.get_chat(token=token, chat_id=chat_id)
    except telegram_client.TelegramApiError as exc:
        description = (exc.description or "").lower()
        logger.warning(
            "notify_verify_failed store_id=%s username=%s err=%s",
            store.id,
            username,
            (exc.description or "")[:200],
        )
        if any(
            marker in description
            for marker in (
                "chat not found",
                "user not found",
                "peer_id_invalid",
                "can't find",
                "bot was blocked",
                "bot can't initiate",
                "forbidden",
            )
        ):
            raise ClientError(
                "NOTIFY_BOT_NOT_STARTED",
                "User has not started the bot or chat is unavailable",
                400,
            ) from exc
        raise ClientError(
            "TELEGRAM_VERIFY_FAILED",
            (exc.description or "Telegram verify failed")[:500],
            400,
        ) from exc

    chat_username = str(chat.get("username") or "").strip().lstrip("@")
    if chat_username and chat_username.lower() != username.lower():
        raise ClientError(
            "TELEGRAM_VERIFY_FAILED",
            "Telegram username does not match",
            400,
        )

    return {
        "ok": True,
        "notify_telegram": username,
        "verified": True,
    }
