"""Telegram webhook verification and minimal update handling."""

from __future__ import annotations

import logging
import re
import secrets
from typing import Any
from urllib.parse import quote
from uuid import UUID

from django.conf import settings
from django.db.models import F

from . import telegram_client
from .telegram_webapp_labels import webapp_cta_for_store
from .crypto import decrypt_text
from .customer_telegram import sync_customer_from_telegram
from .exceptions import ClientError
from .models import BotCommand, Store, StoreBot
from .period import iso_dt, utc_now

logger = logging.getLogger(__name__)

SECRET_HEADER = "X-Telegram-Bot-Api-Secret-Token"


def generate_webhook_secret() -> str:
    return secrets.token_urlsafe(32)[:64]


def storefront_webapp_url(store: Store) -> str:
    origin = (getattr(settings, "PUBLIC_ORIGIN", "") or "").rstrip("/")
    base = f"{origin}/s/{store.slug}"
    version = (getattr(settings, "STATIC_ASSET_VERSION", "") or "").strip()
    if not version:
        return base
    return f"{base}?v={quote(version, safe='')}"


def webhook_url_for_store(store: Store) -> str:
    base = (getattr(settings, "WEBHOOK_BASE_URL", "") or "").rstrip("/")
    return f"{base}/api/webhooks/telegram/{store.public_id}"


def ensure_webhook_secret(bot: StoreBot) -> bool:
    """Fill empty webhook_secret. Returns True if field changed."""
    if (bot.webhook_secret or "").strip():
        return False
    bot.webhook_secret = generate_webhook_secret()
    return True


def _resolve_running_bot(public_id: UUID | str) -> tuple[Store, StoreBot, str]:
    try:
        pid = public_id if isinstance(public_id, UUID) else UUID(str(public_id))
    except (TypeError, ValueError) as exc:
        raise ClientError("STORE_NOT_FOUND", "Store not found", 404) from exc

    store = Store.objects.filter(public_id=pid).select_related("bot").first()
    if store is None:
        raise ClientError("STORE_NOT_FOUND", "Store not found", 404)

    bot = getattr(store, "bot", None)
    if bot is None or not bot.is_running or not bot.token_encrypted:
        raise ClientError("STORE_NOT_FOUND", "Store not found", 404)

    token = decrypt_text(bot.token_encrypted)
    if not token:
        raise ClientError("STORE_NOT_FOUND", "Store not found", 404)
    return store, bot, token


def verify_webhook_secret(*, bot: StoreBot, secret_token: str | None) -> None:
    expected = (bot.webhook_secret or "").strip()
    provided = (secret_token or "").strip()
    if not expected or not provided or not secrets.compare_digest(provided, expected):
        raise ClientError("WEBHOOK_UNAUTHORIZED", "Invalid webhook secret", 401)


def _bump_start_usage(store_id: int) -> None:
    BotCommand.objects.filter(store_id=store_id, command="start").update(
        usage_count=F("usage_count") + 1
    )


def _interpolate_welcome(template: str, from_user: dict[str, Any]) -> str:
    first = str(from_user.get("first_name") or "").strip()
    last = str(from_user.get("last_name") or "").strip()
    text = (
        template.replace("{user.first_name}", first)
        .replace("{user.last_name}", last)
        .replace("{first_name}", first)
        .replace("{last_name}", last)
    )
    text = re.sub(r"[ \t]{2,}", " ", text)
    text = re.sub(r" +([!?.,;:])", r"\1", text)
    return text.strip()


def _handle_start(*, store: Store, bot: StoreBot, token: str, message: dict[str, Any]) -> None:
    from_user = message.get("from")
    chat = message.get("chat")
    if not isinstance(from_user, dict) or not isinstance(chat, dict):
        return
    chat_id = chat.get("id")
    if chat_id is None:
        return

    _bump_start_usage(store.id)

    if not bot.welcome_enabled:
        return

    raw = (bot.welcome_message or "").strip() or f"Welcome to {store.name}!"
    text = _interpolate_welcome(raw, from_user)
    reply_markup = {
        "inline_keyboard": [
            [
                {
                    "text": webapp_cta_for_store(store),
                    "web_app": {"url": storefront_webapp_url(store)},
                }
            ]
        ]
    }
    try:
        telegram_client.send_message(
            token=token,
            chat_id=int(chat_id),
            text=text,
            reply_markup=reply_markup,
        )
    except telegram_client.TelegramApiError:
        logger.warning("telegram_welcome_send_failed store_id=%s", store.id)


def _handle_callback_query(*, token: str, callback_query: dict[str, Any]) -> None:
    query_id = str(callback_query.get("id") or "")
    if not query_id:
        return
    try:
        telegram_client.answer_callback_query(token=token, callback_query_id=query_id)
    except telegram_client.TelegramApiError:
        logger.warning("telegram_answer_callback_failed")


def handle_telegram_webhook(
    *,
    public_id: UUID | str,
    secret_token: str | None,
    update: dict[str, Any],
) -> dict[str, bool]:
    if not isinstance(update, dict):
        raise ClientError("INVALID_UPDATE", "Update must be an object", 400)

    store, bot, token = _resolve_running_bot(public_id)
    verify_webhook_secret(bot=bot, secret_token=secret_token)

    message = update.get("message")
    if isinstance(message, dict):
        from_user = message.get("from")
        if isinstance(from_user, dict):
            sync_customer_from_telegram(store, from_user)
        text = str(message.get("text") or "").strip()
        if text.startswith("/start"):
            _handle_start(store=store, bot=bot, token=token, message=message)

    callback_query = update.get("callback_query")
    if isinstance(callback_query, dict):
        from_user = callback_query.get("from")
        if isinstance(from_user, dict):
            sync_customer_from_telegram(store, from_user)
        _handle_callback_query(token=token, callback_query=callback_query)

    return {"ok": True}


def serialize_telegram_health(bot: StoreBot) -> dict[str, Any]:
    error_code = (bot.last_sync_error_code or "").strip() or None
    error_detail = (bot.last_sync_error_detail or "").strip() or None
    # Running + webhook ok + profile still in Celery — not a user-visible error.
    if (
        bot.is_running
        and bot.webhook_ok
        and not bot.profile_ok
        and error_code is None
    ):
        sync_status = "pending"
    elif bot.last_synced_at is None and error_code is None:
        sync_status = "pending"
    elif error_code is not None and error_code != "TELEGRAM_PROFILE_PARTIAL":
        sync_status = "error"
    else:
        sync_status = "ok"
    username = (bot.username or "").strip().lstrip("@") or None
    return {
        "sync_status": sync_status,
        "webhook_ok": bool(bot.webhook_ok),
        "profile_ok": bool(bot.profile_ok),
        "username": username,
        "last_error_code": error_code,
        "last_error_detail": error_detail,
        "synced_at": iso_dt(bot.last_synced_at),
    }


def persist_bot_telegram_health(
    bot: StoreBot,
    *,
    webhook_ok: bool,
    profile_ok: bool,
    error_code: str | None = None,
    error_detail: str | None = None,
    username: str | None = None,
    is_running: bool | None = None,
) -> None:
    update_fields = [
        "webhook_ok",
        "profile_ok",
        "last_sync_error_code",
        "last_sync_error_detail",
        "last_synced_at",
        "updated_at",
    ]
    bot.webhook_ok = webhook_ok
    bot.profile_ok = profile_ok
    bot.last_sync_error_code = (error_code or "")[:64]
    bot.last_sync_error_detail = (error_detail or "")[:2000]
    bot.last_synced_at = utc_now()
    if username is not None:
        cleaned = username.strip().lstrip("@")[:64]
        if cleaned:
            bot.username = cleaned
            update_fields.append("username")
    if is_running is not None:
        bot.is_running = is_running
        update_fields.append("is_running")
    bot.save(update_fields=update_fields)


def _telegram_error_detail(exc: telegram_client.TelegramApiError) -> str:
    return (exc.description or "Telegram API error")[:500]


def _is_transient_telegram_failure(exc: ClientError) -> bool:
    detail = (exc.detail or "").lower()
    if exc.code == "TELEGRAM_RATE_LIMITED":
        return True
    return exc.code == "TELEGRAM_WEBHOOK_FAILED" and (
        "too many requests" in detail or "retry after" in detail
    )


def sync_telegram_critical(*, store: Store, bot: StoreBot, token: str) -> str | None:
    """Synchronous getMe + setWebhook + setChatMenuButton. Raises ClientError on failure."""
    if not (bot.webhook_secret or "").strip():
        raise ClientError("TELEGRAM_WEBHOOK_FAILED", "Webhook secret is missing", 400)

    try:
        me = telegram_client.get_me(token=token)
    except telegram_client.TelegramApiError as exc:
        logger.warning("telegram_get_me_failed store_id=%s", store.id)
        raise ClientError("TELEGRAM_GET_ME_FAILED", _telegram_error_detail(exc), 400) from exc

    username = str(me.get("username") or "").strip().lstrip("@")[:64] or None

    try:
        telegram_client.set_webhook(
            token=token,
            url=webhook_url_for_store(store),
            secret_token=bot.webhook_secret,
        )
        telegram_client.set_chat_menu_button(
            token=token,
            web_app_url=storefront_webapp_url(store),
            text=webapp_cta_for_store(store),
        )
    except telegram_client.TelegramApiError as exc:
        logger.warning("telegram_register_hooks_failed store_id=%s", store.id)
        raise ClientError("TELEGRAM_WEBHOOK_FAILED", _telegram_error_detail(exc), 400) from exc

    return username


def sync_telegram_profile_only(*, store: Store, bot: StoreBot, token: str) -> bool:
    """Best-effort setMyName / Description / ShortDescription / Commands (no getMe)."""
    ok = True
    name = ((bot.display_name or "").strip() or (store.name or "").strip())[:64]
    if name:
        try:
            telegram_client.set_my_name(token=token, name=name)
        except telegram_client.TelegramApiError:
            logger.warning("telegram_set_my_name_failed store_id=%s", store.id)
            ok = False

    description = (bot.description or "").strip()
    try:
        telegram_client.set_my_description(token=token, description=description[:512])
    except telegram_client.TelegramApiError:
        logger.warning("telegram_set_my_description_failed store_id=%s", store.id)
        ok = False

    # Same copy on the bot profile page (Telegram caps short description at 120).
    try:
        telegram_client.set_my_short_description(
            token=token,
            short_description=description[:120],
        )
    except telegram_client.TelegramApiError:
        logger.warning("telegram_set_my_short_description_failed store_id=%s", store.id)
        ok = False

    try:
        rows = list(
            BotCommand.objects.filter(store_id=store.id, is_active=True)
            .order_by("sort_order", "id")
            .values_list("command", "description")
        )
        commands: list[dict[str, str]] = []
        for raw_cmd, raw_desc in rows:
            command = str(raw_cmd or "").strip().lstrip("/")[:32]
            if not command:
                continue
            desc = str(raw_desc or "").strip()[:256] or command
            commands.append({"command": command, "description": desc})
        telegram_client.set_my_commands(token=token, commands=commands)
    except telegram_client.TelegramApiError:
        logger.warning("telegram_set_my_commands_failed store_id=%s", store.id)
        ok = False

    return ok


def sync_telegram_profile(*, store: Store, bot: StoreBot, token: str) -> tuple[bool, str | None]:
    """Best-effort getMe username + setMyName / Description / ShortDescription / Commands."""
    username: str | None = None
    ok = True
    try:
        me = telegram_client.get_me(token=token)
        username = str(me.get("username") or "").strip().lstrip("@")[:64] or None
    except telegram_client.TelegramApiError:
        logger.warning("telegram_get_me_failed store_id=%s", store.id)
        ok = False

    if not sync_telegram_profile_only(store=store, bot=bot, token=token):
        ok = False
    return ok, username


def delete_telegram_webhook_sync(*, token: str) -> None:
    """Synchronous deleteWebhook. Raises ClientError on failure."""
    try:
        telegram_client.delete_webhook(token=token)
    except telegram_client.TelegramApiError as exc:
        logger.warning("telegram_delete_webhook_failed")
        raise ClientError("TELEGRAM_WEBHOOK_FAILED", _telegram_error_detail(exc), 400) from exc


def apply_running_bot_telegram_sync(store: Store, bot: StoreBot, token: str) -> StoreBot:
    """
    Critical sync + best-effort profile for a bot that should stay running.
    On critical failure persists is_running=False and re-raises ClientError.
    """
    try:
        username = sync_telegram_critical(store=store, bot=bot, token=token)
    except ClientError as exc:
        transient = _is_transient_telegram_failure(exc)
        persist_bot_telegram_health(
            bot,
            webhook_ok=bot.webhook_ok if transient else False,
            profile_ok=bot.profile_ok if transient else False,
            error_code=exc.code,
            error_detail=exc.detail,
            is_running=None if transient else False,
        )
        raise

    profile_ok = sync_telegram_profile_only(store=store, bot=bot, token=token)
    persist_bot_telegram_health(
        bot,
        webhook_ok=True,
        profile_ok=profile_ok,
        error_code=None if profile_ok else "TELEGRAM_PROFILE_PARTIAL",
        error_detail=None
        if profile_ok
        else "Failed to sync bot name, description, or commands",
        username=username,
        is_running=True,
    )
    return bot


def apply_running_bot_profile_sync(store: Store, bot: StoreBot, token: str) -> StoreBot:
    """
    Best-effort profile/commands sync for Celery — does not call setWebhook again
    (webhook is set synchronously in start_bot / token change / resync).
    """
    username: str | None = None
    try:
        me = telegram_client.get_me(token=token)
        username = (me.get("username") or "").strip() or None
    except telegram_client.TelegramApiError:
        username = (bot.username or "").strip().lstrip("@") or None

    profile_ok = sync_telegram_profile_only(store=store, bot=bot, token=token)
    persist_bot_telegram_health(
        bot,
        webhook_ok=bool(bot.webhook_ok),
        profile_ok=profile_ok,
        error_code=None if profile_ok else "TELEGRAM_PROFILE_PARTIAL",
        error_detail=None
        if profile_ok
        else "Failed to sync bot name, description, or commands",
        username=username,
        is_running=None,
    )
    return bot
