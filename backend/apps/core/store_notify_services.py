"""Store notify Telegram settings — bind by telegram user id, display username."""

from __future__ import annotations

import logging
from typing import Any

from django.db import transaction

from .exceptions import ClientError
from .models import Store, StoreCustomer

logger = logging.getLogger(__name__)


def _normalize_username(value: str) -> str:
    return (value or "").strip().lstrip("@")


def _find_started_customer(store: Store, username: str) -> StoreCustomer | None:
    """Bot webhook syncs /start into StoreCustomer with telegram_id."""
    uname = _normalize_username(username)
    if not uname:
        return None
    return (
        StoreCustomer.objects.filter(
            store_id=store.id,
            telegram_id__isnull=False,
            username__iexact=uname,
        )
        .only("id", "username", "telegram_id")
        .first()
    )


def _serialize_notify(store: Store, *, verified: bool) -> dict[str, Any]:
    return {
        "notify_telegram": store.notify_telegram or "",
        "notify_telegram_id": store.notify_telegram_id,
        "verified": verified,
    }


@transaction.atomic
def update_store_notify_telegram(store: Store, *, notify_telegram: str, user_id: int) -> dict[str, Any]:
    username = _normalize_username(notify_telegram)
    locked = Store.objects.select_for_update().get(pk=store.pk)

    if not username:
        locked.notify_telegram = ""
        locked.notify_telegram_id = None
        locked.save(update_fields=["notify_telegram", "notify_telegram_id", "updated_at"])
        from .services import invalidate_user_read_cache

        invalidate_user_read_cache(user_id)
        return _serialize_notify(locked, verified=False)

    customer = _find_started_customer(store, username)
    if customer is None or customer.telegram_id is None:
        raise ClientError(
            "NOTIFY_BOT_NOT_STARTED",
            "Open the store bot and tap Start — we need you in the customer list before notifications work",
            400,
        )

    locked.notify_telegram = (customer.username or username)[:64]
    locked.notify_telegram_id = int(customer.telegram_id)
    locked.save(update_fields=["notify_telegram", "notify_telegram_id", "updated_at"])

    from .services import invalidate_user_read_cache

    invalidate_user_read_cache(user_id)
    return _serialize_notify(locked, verified=True)


def verify_store_notify_telegram(store: Store, *, notify_telegram: str) -> dict[str, Any]:
    username = _normalize_username(notify_telegram)
    if not username:
        raise ClientError(
            "NOTIFY_USERNAME_REQUIRED",
            "Notify Telegram username is required",
            422,
        )

    customer = _find_started_customer(store, username)
    if customer is None or customer.telegram_id is None:
        logger.info(
            "notify_verify_no_customer store_id=%s username=%s",
            store.id,
            username,
        )
        raise ClientError(
            "NOTIFY_BOT_NOT_STARTED",
            "Open the store bot and tap Start — we need you in the customer list before notifications work",
            400,
        )

    return {
        "ok": True,
        "notify_telegram": (customer.username or username)[:64],
        "notify_telegram_id": int(customer.telegram_id),
        "verified": True,
        "customer_id": customer.id,
    }


def sync_store_notify_username_from_customer(store: Store, customer: StoreCustomer) -> None:
    """Keep display username in sync when Telegram @handle changes (id stays fixed)."""
    if customer.telegram_id is None:
        return
    username = _normalize_username(customer.username)
    Store.objects.filter(
        pk=store.id,
        notify_telegram_id=int(customer.telegram_id),
    ).exclude(notify_telegram=username).update(notify_telegram=username[:64])