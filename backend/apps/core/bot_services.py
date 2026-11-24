"""Store bot settings services (token encrypted at rest)."""

from __future__ import annotations

import hashlib
import logging
from datetime import date, timedelta
from typing import Any

from django.db import IntegrityError, transaction
from django.db.models import Count
from django.db.models.functions import TruncDate
from zoneinfo import ZoneInfo

from .crypto import decrypt_text, encrypt_text
from .exceptions import ClientError
from .models import (
    BotBroadcast,
    BotCommand,
    CustomerActivity,
    Order,
    Store,
    StoreBot,
    StoreCustomer,
    StoreMembership,
)
from .period import analytics_period_bounds, utc_now
from .rate_limit import allow_request
from .telegram_webapp_labels import WEBAPP_CTA
from .webhook_services import (
    _is_transient_telegram_failure,
    apply_running_bot_telegram_sync,
    delete_telegram_webhook_sync,
    ensure_webhook_secret,
    persist_bot_telegram_health,
    serialize_telegram_health,
    sync_telegram_critical,
    sync_telegram_profile,
    sync_telegram_profile_only,
)

logger = logging.getLogger(__name__)

_BOT_LIFECYCLE_MAX_PER_MINUTE = 4
_BOT_LIFECYCLE_WINDOW_SEC = 60


def _guard_bot_lifecycle_rate(store_id: int) -> None:
    if not allow_request(
        key=f"bot_lifecycle:s:{store_id}",
        max_requests=_BOT_LIFECYCLE_MAX_PER_MINUTE,
        window_seconds=_BOT_LIFECYCLE_WINDOW_SEC,
        fail_closed=True,
    ):
        raise ClientError(
            "RATE_LIMITED",
            "Wait a moment before starting or stopping the bot again",
            429,
        )


_LOCALIZED_DEFAULTS: dict[str, dict[str, str]] = {
    "en": {
        "start_description": "Hello",
        "description": (
            "Online store in Telegram. Catalog, cart and checkout in one place."
        ),
        "welcome": "Hello, {user.first_name} {user.last_name}!",
        "webapp_cta": WEBAPP_CTA["en"],
    },
    "ru": {
        "start_description": "Привет",
        "description": (
            "Онлайн-магазин в Telegram. Каталог, корзина и оформление заказа в одном месте."
        ),
        "welcome": "Здравствуйте, {user.first_name} {user.last_name}!",
        "webapp_cta": WEBAPP_CTA["ru"],
    },
    "uz": {
        "start_description": "Salom",
        "description": (
            "Telegramdagi onlayn do‘kon. Katalog, savat va buyurtma bir joyda."
        ),
        "welcome": "Assalomu alaykum, {user.first_name} {user.last_name}!",
        "webapp_cta": WEBAPP_CTA["uz"],
    },
}


_LEGACY_START_DESCRIPTIONS = frozenset(
    {
        "Start the bot",
        "Запустить бота",
        "Botni ishga tushirish",
    }
)


def _normalize_locale(locale: str | None) -> str:
    if locale in _LOCALIZED_DEFAULTS:
        return locale
    return "en"


def _defaults_for_locale(locale: str | None) -> dict[str, str]:
    return _LOCALIZED_DEFAULTS[_normalize_locale(locale)]


def _resolve_store_locale(store: Store) -> str:
    owner = (
        StoreMembership.objects.filter(
            store_id=store.id,
            role=StoreMembership.Role.OWNER,
            is_active=True,
        )
        .select_related("user")
        .order_by("id")
        .first()
    )
    if owner is not None:
        return _normalize_locale(getattr(owner.user, "locale", None))
    return "en"


def _mask_token(_last4: str, has_token: bool) -> str:
    if not has_token:
        return ""
    return "•" * 20


def compute_token_fingerprint(plain: str) -> str:
    cleaned = (plain or "").strip()
    if not cleaned:
        return ""
    return hashlib.sha256(cleaned.encode("utf-8")).hexdigest()


def assert_token_not_in_use(*, store_id: int, plain_token: str) -> None:
    fp = compute_token_fingerprint(plain_token)
    if not fp:
        return
    conflict = (
        StoreBot.objects.filter(
            token_fingerprint=fp,
            is_running=True,
        )
        .exclude(store_id=store_id)
        .only("id", "store_id")
        .first()
    )
    if conflict is not None:
        raise ClientError(
            "BOT_TOKEN_ALREADY_IN_USE",
            "This bot token is already running in another store",
            409,
        )


def is_bot_running_for_store(bot: StoreBot | None) -> bool:
    if bot is None or not bot.token_encrypted or not bot.is_running:
        return False
    fp = (bot.token_fingerprint or "").strip()
    if not fp:
        # Legacy without fingerprint still counts as running for THIS store.
        return True
    # If another store is also marked running with same fp (shouldn't happen
    # after constraint), deny.
    other = (
        StoreBot.objects.filter(
            token_fingerprint=fp,
            is_running=True,
        )
        .exclude(pk=bot.pk)
        .exists()
    )
    if other:
        return False
    return True


def ensure_bot(store: Store, *, locale: str | None = None) -> StoreBot:
    loc = _normalize_locale(locale) if locale else _resolve_store_locale(store)
    bundle = _defaults_for_locale(loc)

    bot, created = StoreBot.objects.get_or_create(
        store=store,
        defaults={
            "display_name": store.name,
            "description": bundle["description"],
            "welcome_message": bundle["welcome"],
            "welcome_enabled": True,
        },
    )

    # One-time fill for legacy empty fields (do not overwrite user edits).
    fill_fields: list[str] = []
    if not (bot.description or "").strip():
        bot.description = bundle["description"]
        fill_fields.append("description")
    if not (bot.welcome_message or "").strip():
        bot.welcome_message = bundle["welcome"]
        fill_fields.append("welcome_message")
    if fill_fields:
        bot.save(update_fields=[*fill_fields, "updated_at"])

    # Default command set: only /start, localized once at creation.
    if created or not BotCommand.objects.filter(store_id=store.id).exists():
        BotCommand.objects.get_or_create(
            store=store,
            command="start",
            defaults={
                "description": bundle["start_description"],
                "is_active": True,
                "sort_order": 0,
            },
        )
    else:
        start_cmd = BotCommand.objects.filter(store_id=store.id, command="start").first()
        if start_cmd is not None:
            current = (start_cmd.description or "").strip()
            if not current or current in _LEGACY_START_DESCRIPTIONS:
                start_cmd.description = bundle["start_description"]
                start_cmd.save(update_fields=["description"])
    return bot


def _bot_stats(store_id: int) -> dict[str, int]:
    since = utc_now() - timedelta(days=7)
    orders_7d = Order.objects.filter(store_id=store_id, created_at__gte=since).count()
    users_7d = StoreCustomer.objects.filter(store_id=store_id, created_at__gte=since).count()
    messages_7d = CustomerActivity.objects.filter(
        store_id=store_id, created_at__gte=since
    ).count()
    return {
        "messages_7d": messages_7d,
        "users_7d": users_7d,
        "orders_7d": orders_7d,
    }


def _count_rows_by_local_day(
    qs,
    *,
    since,
    until,
    first_day: date,
    days: int,
    reporting_tz: ZoneInfo,
) -> tuple[list[str], list[int]]:
    rows = (
        qs.filter(created_at__gte=since, created_at__lt=until)
        .annotate(day=TruncDate("created_at", tzinfo=reporting_tz))
        .values("day")
        .annotate(c=Count("id"))
    )
    by_day: dict[date, int] = {}
    for row in rows:
        bucket = row["day"]
        if hasattr(bucket, "date"):
            bucket = bucket.date()
        by_day[bucket] = int(row["c"] or 0)
    labels: list[str] = []
    values: list[int] = []
    for i in range(days):
        day = first_day + timedelta(days=i)
        labels.append(day.isoformat())
        values.append(by_day.get(day, 0))
    return labels, values


def bot_activity_charts(
    store: Store,
    *,
    period: str | None,
    reporting_tz: ZoneInfo,
) -> dict[str, Any]:
    period_key, since, until, _, _, days, first_day = analytics_period_bounds(
        period, tz=reporting_tz
    )
    store_id = store.id
    messages = _count_rows_by_local_day(
        CustomerActivity.objects.filter(store_id=store_id),
        since=since,
        until=until,
        first_day=first_day,
        days=days,
        reporting_tz=reporting_tz,
    )
    users = _count_rows_by_local_day(
        StoreCustomer.objects.filter(store_id=store_id),
        since=since,
        until=until,
        first_day=first_day,
        days=days,
        reporting_tz=reporting_tz,
    )
    orders = _count_rows_by_local_day(
        Order.objects.filter(store_id=store_id),
        since=since,
        until=until,
        first_day=first_day,
        days=days,
        reporting_tz=reporting_tz,
    )
    return {
        "period": period_key,
        "charts": {
            "messages": {"labels": messages[0], "values": messages[1]},
            "users": {"labels": users[0], "values": users[1]},
            "orders": {"labels": orders[0], "values": orders[1]},
        },
    }


def serialize_bot(bot: StoreBot) -> dict[str, Any]:
    has_token = bool(bot.token_encrypted)
    return {
        "display_name": bot.display_name or "",
        "username": bot.username or "",
        "description": bot.description or "",
        "token_masked": _mask_token(bot.token_last4, has_token),
        "token_last4": bot.token_last4 or "",
        "has_token": has_token,
        "welcome_enabled": bot.welcome_enabled,
        "welcome_message": bot.welcome_message or "",
        "is_running": is_bot_running_for_store(bot),
        "stats": _bot_stats(bot.store_id),
        "telegram": serialize_telegram_health(bot),
    }


def get_bot(store: Store, *, locale: str | None = None) -> dict[str, Any]:
    return serialize_bot(ensure_bot(store, locale=locale))


def update_bot(
    store: Store,
    data: dict[str, Any],
    *,
    locale: str | None = None,
) -> dict[str, Any]:
    with transaction.atomic():
        bot = StoreBot.objects.select_for_update().filter(store_id=store.id).first()
        if bot is None:
            bot = ensure_bot(store, locale=locale)
            bot = StoreBot.objects.select_for_update().get(pk=bot.pk)

        token_saved = False
        profile_fields_changed = False
        if "display_name" in data and data["display_name"] is not None:
            bot.display_name = str(data["display_name"]).strip()[:128]
            profile_fields_changed = True
        # username is owned by Telegram getMe — never write from PATCH.
        if "description" in data and data["description"] is not None:
            bot.description = str(data["description"])
            profile_fields_changed = True
        if "welcome_enabled" in data and data["welcome_enabled"] is not None:
            bot.welcome_enabled = bool(data["welcome_enabled"])
        if "welcome_message" in data and data["welcome_message"] is not None:
            bot.welcome_message = str(data["welcome_message"])[:4096]
            profile_fields_changed = True
        if "token" in data and data["token"] is not None:
            token = str(data["token"]).strip()
            if token:
                assert_token_not_in_use(store_id=store.id, plain_token=token)
                bot.token_encrypted = encrypt_text(token)
                bot.token_last4 = token[-4:] if len(token) >= 4 else token
                bot.token_fingerprint = compute_token_fingerprint(token)
                ensure_webhook_secret(bot)
                token_saved = True
                profile_fields_changed = True
            else:
                bot.token_encrypted = ""
                bot.token_last4 = ""
                bot.token_fingerprint = ""
                profile_fields_changed = True
        bot.save()
        was_running = bot.is_running
        has_token = bool(bot.token_encrypted)
        bot_pk = bot.pk

    store = Store.objects.select_related("bot").get(pk=store.id)
    bot = store.bot
    if bot is None or bot.pk != bot_pk:
        bot = StoreBot.objects.get(pk=bot_pk)

    # Token change while running: sync critical path in-request (no fire-and-forget).
    if token_saved and was_running and has_token:
        plain = decrypt_text(bot.token_encrypted)
        if not plain:
            raise ClientError("TOKEN_DECRYPT_FAILED", "Unable to decrypt bot token", 500)
        bot = apply_running_bot_telegram_sync(store, bot, plain)
        return serialize_bot(bot)

    if profile_fields_changed and was_running and has_token:
        plain = decrypt_text(bot.token_encrypted)
        if plain:
            profile_ok, username = sync_telegram_profile(store=store, bot=bot, token=plain)
            persist_bot_telegram_health(
                bot,
                webhook_ok=bot.webhook_ok,
                profile_ok=profile_ok,
                error_code=None if profile_ok else "TELEGRAM_PROFILE_PARTIAL",
                error_detail=None
                if profile_ok
                else "Failed to sync bot name, description, or commands",
                username=username,
            )

    return serialize_bot(bot)


def reveal_bot_token(*, store: Store, user, membership: StoreMembership | None) -> dict[str, str]:
    is_owner = membership is not None and membership.role == StoreMembership.Role.OWNER
    if not is_owner and not user.is_platform_admin:
        raise ClientError("OWNER_REQUIRED", "Only the store owner can reveal the bot token", 403)

    if not allow_request(
        key=f"bot_token_reveal:u:{user.id}",
        max_requests=5,
        window_seconds=60,
        fail_closed=True,
    ):
        raise ClientError("RATE_LIMITED", "Too many token reveal attempts", 429)

    bot = ensure_bot(store)
    if not bot.token_encrypted:
        raise ClientError("TOKEN_MISSING", "Bot token is not set", 404)
    token = decrypt_text(bot.token_encrypted)
    if not token:
        raise ClientError("TOKEN_DECRYPT_FAILED", "Unable to decrypt bot token", 500)
    return {"token": token}


def start_bot(store: Store) -> dict[str, Any]:
    _guard_bot_lifecycle_rate(store.id)
    with transaction.atomic():
        bot = ensure_bot(store)
        bot = StoreBot.objects.select_for_update().get(pk=bot.pk)
        if not bot.token_encrypted:
            raise ClientError("TOKEN_MISSING", "Set a bot token before starting", 400)
        if bot.is_running and bot.webhook_ok:
            return serialize_bot(bot)
        if ensure_webhook_secret(bot):
            bot.save(update_fields=["webhook_secret", "updated_at"])
        bot_pk = bot.pk

    store = Store.objects.select_related("bot").get(pk=store.id)
    bot = store.bot
    if bot is None:
        bot = StoreBot.objects.get(pk=bot_pk)
    plain = decrypt_text(bot.token_encrypted)
    if not plain:
        raise ClientError("TOKEN_DECRYPT_FAILED", "Unable to decrypt bot token", 500)

    assert_token_not_in_use(store_id=store.id, plain_token=plain)

    try:
        username = sync_telegram_critical(store=store, bot=bot, token=plain)
    except ClientError as exc:
        transient = _is_transient_telegram_failure(exc)
        with transaction.atomic():
            bot = StoreBot.objects.select_for_update().get(pk=bot_pk)
            persist_bot_telegram_health(
                bot,
                webhook_ok=bot.webhook_ok if transient else False,
                profile_ok=bot.profile_ok if transient else False,
                error_code=exc.code,
                error_detail=exc.detail,
                is_running=None if transient else False,
            )
        raise

    try:
        with transaction.atomic():
            bot = StoreBot.objects.select_for_update().get(pk=bot_pk)
            if not (bot.token_fingerprint or "").strip():
                bot.token_fingerprint = compute_token_fingerprint(plain)
                bot.save(update_fields=["token_fingerprint", "updated_at"])
            persist_bot_telegram_health(
                bot,
                webhook_ok=True,
                profile_ok=False,
                error_code=None,
                error_detail=None,
                username=username,
                is_running=True,
            )
    except IntegrityError as exc:
        raise ClientError(
            "BOT_TOKEN_ALREADY_IN_USE",
            "This bot token is already running in another store",
            409,
        ) from exc

    # Profile/commands are slower — finish in Celery so the API returns quickly.
    try:
        from .tasks import sync_bot_telegram_profile_task

        sync_bot_telegram_profile_task.delay(store.id)
    except Exception:
        logger.warning("enqueue_bot_profile_sync_failed store_id=%s", store.id, exc_info=True)
        sync_telegram_profile_only(store=store, bot=bot, token=plain)

    return serialize_bot(StoreBot.objects.get(pk=bot_pk))


def stop_bot(store: Store) -> dict[str, Any]:
    _guard_bot_lifecycle_rate(store.id)
    with transaction.atomic():
        bot = ensure_bot(store)
        bot = StoreBot.objects.select_for_update().get(pk=bot.pk)
        if not bot.is_running:
            return serialize_bot(bot)
        plain = decrypt_text(bot.token_encrypted) if bot.token_encrypted else ""
        bot.is_running = False
        bot.save(update_fields=["is_running", "updated_at"])
        bot_pk = bot.pk

    if plain:
        try:
            delete_telegram_webhook_sync(token=plain)
            with transaction.atomic():
                bot = StoreBot.objects.select_for_update().get(pk=bot_pk)
                persist_bot_telegram_health(
                    bot,
                    webhook_ok=False,
                    profile_ok=bot.profile_ok,
                    error_code=None,
                    error_detail=None,
                    is_running=False,
                )
        except ClientError as exc:
            with transaction.atomic():
                bot = StoreBot.objects.select_for_update().get(pk=bot_pk)
                persist_bot_telegram_health(
                    bot,
                    webhook_ok=False,
                    profile_ok=False,
                    error_code=exc.code,
                    error_detail=exc.detail,
                    is_running=False,
                )
    else:
        with transaction.atomic():
            bot = StoreBot.objects.select_for_update().get(pk=bot_pk)
            persist_bot_telegram_health(
                bot,
                webhook_ok=False,
                profile_ok=False,
                error_code=None,
                error_detail=None,
                is_running=False,
            )

    bot = StoreBot.objects.get(pk=bot_pk)
    return serialize_bot(bot)


def resync_telegram(store: Store) -> dict[str, Any]:
    _guard_bot_lifecycle_rate(store.id)
    with transaction.atomic():
        bot = ensure_bot(store)
        bot = StoreBot.objects.select_for_update().get(pk=bot.pk)
        if not bot.token_encrypted:
            raise ClientError("TOKEN_MISSING", "Set a bot token before syncing", 400)
        if not bot.is_running:
            raise ClientError("BOT_NOT_RUNNING", "Start the bot before resync", 400)
        if ensure_webhook_secret(bot):
            bot.save(update_fields=["webhook_secret", "updated_at"])
        bot_pk = bot.pk

    store = Store.objects.select_related("bot").get(pk=store.id)
    bot = store.bot
    if bot is None:
        bot = StoreBot.objects.get(pk=bot_pk)
    plain = decrypt_text(bot.token_encrypted)
    if not plain:
        raise ClientError("TOKEN_DECRYPT_FAILED", "Unable to decrypt bot token", 500)

    bot = apply_running_bot_telegram_sync(store, bot, plain)
    return serialize_bot(bot)


def serialize_command(cmd: BotCommand) -> dict[str, Any]:
    return {
        "id": cmd.id,
        "command": cmd.command,
        "description": cmd.description,
        "is_active": cmd.is_active,
        "usage_count": int(cmd.usage_count or 0),
    }


def list_commands(store: Store, *, locale: str | None = None) -> dict[str, Any]:
    ensure_bot(store, locale=locale)
    items = [
        serialize_command(c)
        for c in BotCommand.objects.filter(store_id=store.id).order_by("sort_order", "id")
    ]
    return {"items": items, "total": len(items)}


def update_command(store: Store, command_id: int, data: dict[str, Any]) -> dict[str, Any]:
    with transaction.atomic():
        cmd = BotCommand.objects.select_for_update().filter(store_id=store.id, pk=command_id).first()
        if cmd is None:
            raise ClientError("COMMAND_NOT_FOUND", "Command not found", 404)
        if "is_active" in data and data["is_active"] is not None:
            cmd.is_active = bool(data["is_active"])
        if "description" in data and data["description"] is not None:
            cmd.description = str(data["description"])[:255]
        cmd.save()

    store = Store.objects.select_related("bot").get(pk=store.id)
    bot = getattr(store, "bot", None)
    if bot is not None and bot.is_running and bot.token_encrypted:
        plain = decrypt_text(bot.token_encrypted)
        if plain:
            profile_ok, username = sync_telegram_profile(store=store, bot=bot, token=plain)
            persist_bot_telegram_health(
                bot,
                webhook_ok=bot.webhook_ok,
                profile_ok=profile_ok,
                error_code=None if profile_ok else "TELEGRAM_PROFILE_PARTIAL",
                error_detail=None
                if profile_ok
                else "Failed to sync bot name, description, or commands",
                username=username,
            )
    return serialize_command(cmd)


def serialize_broadcast(row: BotBroadcast) -> dict[str, Any]:
    when = row.sent_at or row.scheduled_at or row.created_at
    return {
        "id": row.id,
        "title": row.title,
        "audience": row.audience or "",
        "status": row.status,
        "delivered_count": int(row.delivered_count or 0),
        "audience_count": int(row.audience_count or 0),
        "delivered": f"{int(row.delivered_count or 0)} / {int(row.audience_count or 0)}",
        "at": when.isoformat() if when else None,
    }


def list_broadcasts(store: Store) -> dict[str, Any]:
    rows = list(BotBroadcast.objects.filter(store_id=store.id).order_by("-created_at", "-id")[:100])
    items = [serialize_broadcast(row) for row in rows]
    return {"items": items, "total": len(items)}


def list_bot_events(store: Store, *, limit: int = 12) -> dict[str, Any]:
    events: list[dict[str, Any]] = []

    for order in Order.objects.filter(store_id=store.id).order_by("-created_at")[:limit]:
        events.append(
            {
                "id": f"order:{order.id}",
                "kind": "order",
                "ref": order.number,
                "at": order.created_at.isoformat(),
            }
        )

    for customer in StoreCustomer.objects.filter(store_id=store.id).order_by("-created_at")[:limit]:
        ref = (customer.username or customer.display_name or "").strip()
        if ref and not ref.startswith("@"):
            ref = f"@{ref}" if customer.username else ref
        events.append(
            {
                "id": f"customer:{customer.id}",
                "kind": "customer",
                "ref": ref or str(customer.id),
                "at": customer.created_at.isoformat(),
            }
        )

    for broadcast in BotBroadcast.objects.filter(
        store_id=store.id,
        status=BotBroadcast.Status.SENT,
    ).order_by("-sent_at", "-id")[:limit]:
        when = broadcast.sent_at or broadcast.updated_at
        events.append(
            {
                "id": f"broadcast:{broadcast.id}",
                "kind": "broadcast",
                "ref": broadcast.title,
                "at": when.isoformat() if when else None,
            }
        )

    events.sort(key=lambda item: item.get("at") or "", reverse=True)
    items = events[:limit]
    return {"items": items, "total": len(items)}
