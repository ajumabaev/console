"""Market / store onboarding setup (after plan gate)."""

from __future__ import annotations

from typing import Any

from django.db import transaction

from .bot_services import ensure_bot, update_bot
from .crypto import decrypt_text
from .exceptions import ClientError
from .models import Store, StoreBot
from .webhook_services import apply_running_bot_telegram_sync, ensure_webhook_secret


def serialize_market_setup(store: Store | None) -> dict[str, Any]:
    if store is None:
        return {
            "required": False,
            "store_name": "",
            "description": "",
            "bot_username": "",
            "has_token": False,
            "notify_telegram": "",
        }
    bot = getattr(store, "bot", None)
    if bot is None:
        bot = StoreBot.objects.filter(store_id=store.id).first()
    has_token = bool(bot.token_encrypted) if bot else False
    return {
        "required": not bool(store.setup_completed),
        "store_name": store.name or "",
        "description": store.description or "",
        "bot_username": (bot.username if bot else "") or "",
        "has_token": has_token,
        "notify_telegram": store.notify_telegram or "",
    }


def complete_store_setup(
    store: Store,
    *,
    user_id: int,
    name: str,
    description: str,
    bot_token: str,
    bot_username: str,
    notify_telegram: str,
) -> dict[str, Any]:
    cleaned_name = (name or "").strip()
    if not cleaned_name:
        raise ClientError("VALIDATION_ERROR", "Store name is required", 422)

    token = (bot_token or "").strip()
    bot = ensure_bot(store, locale=None)
    if not token and not bot.token_encrypted:
        raise ClientError("VALIDATION_ERROR", "Bot token is required", 422)

    notify = (notify_telegram or "").strip().lstrip("@")
    if not notify:
        raise ClientError("VALIDATION_ERROR", "Notify Telegram username is required", 422)

    # bot_username is accepted for API compat; StoreBot.username is set via getMe only.

    with transaction.atomic():
        store.name = cleaned_name[:128]
        store.description = (description or "").strip()[:200]
        store.notify_telegram = notify[:64]
        store.setup_completed = True
        store.save(
            update_fields=[
                "name",
                "description",
                "notify_telegram",
                "setup_completed",
                "updated_at",
            ]
        )
        bot = StoreBot.objects.select_for_update().filter(store_id=store.id).first()
        if bot is not None and bot.token_encrypted and ensure_webhook_secret(bot):
            bot.save(update_fields=["webhook_secret", "updated_at"])

    # Outside the store transaction so Telegram HTTP is not held under a DB lock.
    # update_bot syncs critical+profile when token changes while running.
    bot_patch: dict[str, Any] = {
        "display_name": cleaned_name,
    }
    if token:
        bot_patch["token"] = token
    update_bot(store, bot_patch)

    # If bot is running and token was not rotated, refresh webhook/menu with new store name.
    store = Store.objects.select_related("bot").get(pk=store.id)
    bot = getattr(store, "bot", None)
    if bot is not None and bot.is_running and bot.token_encrypted and not token:
        plain = decrypt_text(bot.token_encrypted)
        if plain:
            apply_running_bot_telegram_sync(store, bot, plain)

    from .services import invalidate_user_read_cache

    invalidate_user_read_cache(user_id)
    store.refresh_from_db()
    return serialize_market_setup(store)
