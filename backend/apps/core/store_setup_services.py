"""Market / store onboarding setup (after plan gate)."""

from __future__ import annotations

import logging
from typing import Any

from django.db import transaction

from . import telegram_client
from .bot_services import (
    assert_token_not_in_use,
    compute_token_fingerprint,
    ensure_bot,
    is_bot_running_for_store,
    start_bot,
)
from .crypto import decrypt_text, encrypt_text
from .exceptions import ClientError
from .models import Store, StoreBot
from .webhook_services import ensure_webhook_secret

logger = logging.getLogger(__name__)


def serialize_payment_method(store: Store | None) -> dict[str, Any] | None:
    if store is None:
        return None
    last4 = (store.payout_card_last4 or "").strip()
    if not last4 and not (store.payout_card_encrypted or "").strip():
        return None
    return {
        "last4": last4,
        "holder_first_name": store.payout_holder_first_name or "",
        "holder_last_name": store.payout_holder_last_name or "",
        "brand": store.payout_card_brand or "unknown",
    }


def serialize_market_setup(store: Store | None) -> dict[str, Any]:
    from .store_delivery_services import serialize_delivery_settings

    if store is None:
        return {
            "required": False,
            "store_name": "",
            "description": "",
            "bot_username": "",
            "has_token": False,
            "bot_running": False,
            "notify_telegram": "",
            "notify_telegram_id": None,
            "has_payment_method": False,
            "payment_method": None,
            "delivery": serialize_delivery_settings(None),
        }
    bot = getattr(store, "bot", None)
    if bot is None:
        bot = StoreBot.objects.filter(store_id=store.id).first()
    has_token = bool(bot.token_encrypted) if bot else False
    bot_running = is_bot_running_for_store(bot)
    payment = serialize_payment_method(store)
    return {
        "required": not bool(store.setup_completed),
        "store_name": store.name or "",
        "description": store.description or "",
        "bot_username": (bot.username if bot else "") or "",
        "has_token": has_token,
        "bot_running": bot_running,
        "notify_telegram": store.notify_telegram or "",
        "notify_telegram_id": store.notify_telegram_id,
        "has_payment_method": payment is not None,
        "payment_method": payment,
        "delivery": serialize_delivery_settings(store),
    }


def complete_store_setup(
    store: Store,
    *,
    user_id: int,
    name: str,
    description: str,
    bot_token: str,
    bot_username: str,
) -> dict[str, Any]:
    cleaned_name = (name or "").strip()
    if not cleaned_name:
        raise ClientError("VALIDATION_ERROR", "Store name is required", 422)

    # bot_username from request is ignored — username comes only from Telegram getMe.
    _ = bot_username

    token = (bot_token or "").strip()
    bot = ensure_bot(store, locale=None)
    if not token and not bot.token_encrypted:
        raise ClientError("VALIDATION_ERROR", "Bot token is required", 422)

    if token:
        plain_token = token
    else:
        plain_token = decrypt_text(bot.token_encrypted)
        if not plain_token:
            raise ClientError("TOKEN_DECRYPT_FAILED", "Unable to decrypt bot token", 500)

    # Validate token with Telegram before saving.
    try:
        me = telegram_client.get_me(token=plain_token)
    except telegram_client.TelegramApiError as exc:
        logger.warning("store_setup_get_me_failed store_id=%s", store.id)
        detail = (exc.description or "").strip() or "Could not verify the bot token with Telegram"
        raise ClientError("TELEGRAM_GET_ME_FAILED", detail[:500], 400) from exc

    username = str(me.get("username") or "").strip().lstrip("@")[:64]

    # Conflict check before any token persist — so a clash does not save the token.
    assert_token_not_in_use(store_id=store.id, plain_token=plain_token)

    with transaction.atomic():
        store.name = cleaned_name[:128]
        store.description = (description or "").strip()[:200]
        # setup_completed stays False until payout card is saved.
        store.save(
            update_fields=[
                "name",
                "description",
                "updated_at",
            ]
        )

        bot = StoreBot.objects.select_for_update().filter(store_id=store.id).first()
        if bot is None:
            bot = ensure_bot(store, locale=None)
            bot = StoreBot.objects.select_for_update().get(pk=bot.pk)

        bot.display_name = cleaned_name[:128]
        if token:
            bot.token_encrypted = encrypt_text(token)
            bot.token_last4 = token[-4:] if len(token) >= 4 else token
        bot.token_fingerprint = compute_token_fingerprint(plain_token)
        if username:
            bot.username = username
        ensure_webhook_secret(bot)
        bot.save()

    # After DB commit: webhook + is_running. On start failure the token may remain
    # saved, but bot_running stays false — market gate must not advance to payment.
    from .services import invalidate_user_read_cache

    store = Store.objects.select_related("bot").get(pk=store.id)
    try:
        start_bot(store)
    except ClientError:
        invalidate_user_read_cache(user_id)
        raise

    invalidate_user_read_cache(user_id)
    store = Store.objects.select_related("bot").get(pk=store.id)
    if not is_bot_running_for_store(store.bot):
        raise ClientError(
            "BOT_START_FAILED",
            "Bot token was saved but the bot could not be started",
            400,
        )
    return serialize_market_setup(store)
