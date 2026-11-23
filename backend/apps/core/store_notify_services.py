"""Store notify Telegram username settings and verification."""

from __future__ import annotations

import logging
from typing import Any

from django.db import transaction

from .exceptions import ClientError
from .models import Store, StoreCustomer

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


def _find_started_customer(store: Store, username: str) -> StoreCustomer | None:
    """Bot webhook syncs /start and other messages into StoreCustomer with telegram_id."""
    return (
        StoreCustomer.objects.filter(
            store_id=store.id,
            telegram_id__isnull=False,
            username__iexact=username,
        )
        .only("id", "username", "telegram_id")
        .first()
    )


def verify_store_notify_telegram(store: Store, *, notify_telegram: str) -> dict[str, Any]:
    username = _normalize_username(notify_telegram)
    if not username:
        raise ClientError(
            "NOTIFY_USERNAME_REQUIRED",
            "Notify Telegram username is required",
            422,
        )

    customer = _find_started_customer(store, username)
    if customer is None:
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
        "notify_telegram": username,
        "verified": True,
        "customer_id": customer.id,
    }
