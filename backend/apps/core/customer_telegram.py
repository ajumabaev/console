"""Idempotent StoreCustomer sync from Telegram user payloads."""

from __future__ import annotations

from typing import Any

from django.db import IntegrityError, transaction

from .exceptions import ClientError
from .models import Store, StoreCustomer


def normalize_tg_username(raw: str | None) -> str:
    return str(raw or "").strip().lstrip("@")[:64]


def compose_display_name(first_name: str, last_name: str) -> str:
    return " ".join(part for part in (first_name.strip(), last_name.strip()) if part).strip()


def split_display_name(display_name: str) -> tuple[str, str]:
    parts = (display_name or "").strip().split(None, 1)
    if not parts:
        return "", ""
    if len(parts) == 1:
        return parts[0][:128], ""
    return parts[0][:128], parts[1][:128]


def apply_customer_profile(
    customer: StoreCustomer,
    *,
    first_name: str | None = None,
    last_name: str | None = None,
    username: str | None = None,
) -> list[str]:
    """Mutate profile fields in memory; return changed field names (may include display_name)."""
    fields: list[str] = []
    if first_name is not None:
        fn = first_name.strip()[:128]
        if customer.first_name != fn:
            customer.first_name = fn
            fields.append("first_name")
    if last_name is not None:
        ln = last_name.strip()[:128]
        if customer.last_name != ln:
            customer.last_name = ln
            fields.append("last_name")
    if username is not None:
        un = normalize_tg_username(username)
        if customer.username != un:
            customer.username = un
            fields.append("username")
    if "first_name" in fields or "last_name" in fields:
        composed = compose_display_name(customer.first_name, customer.last_name) or "Customer"
        if customer.display_name != composed[:128]:
            customer.display_name = composed[:128]
            fields.append("display_name")
    return fields


def parse_telegram_user(tg_user: dict[str, Any]) -> tuple[int, str, str, str]:
    telegram_id = tg_user.get("id")
    if telegram_id is None:
        raise ClientError("INVALID_UPDATE", "telegram user id is required", 400)
    try:
        tg_id = int(telegram_id)
    except (TypeError, ValueError) as exc:
        raise ClientError("INVALID_UPDATE", "Invalid telegram user id", 400) from exc

    first_name = str(tg_user.get("first_name") or "").strip()[:128]
    last_name = str(tg_user.get("last_name") or "").strip()[:128]
    username = normalize_tg_username(str(tg_user.get("username") or ""))
    return tg_id, first_name, last_name, username


@transaction.atomic
def sync_customer_from_telegram(store: Store, tg_user: dict[str, Any]) -> StoreCustomer:
    """Upsert by (store, telegram_id); save only when profile fields differ."""
    tg_id, first_name, last_name, username = parse_telegram_user(tg_user)
    if not first_name:
        first_name = "Customer"

    customer = (
        StoreCustomer.objects.select_for_update()
        .filter(store_id=store.id, telegram_id=tg_id)
        .first()
    )
    if customer is None:
        try:
            customer = StoreCustomer.objects.create(
                store=store,
                telegram_id=tg_id,
                first_name=first_name,
                last_name=last_name,
                username=username,
                display_name=(compose_display_name(first_name, last_name) or "Customer")[:128],
            )
        except IntegrityError:
            customer = (
                StoreCustomer.objects.select_for_update()
                .filter(store_id=store.id, telegram_id=tg_id)
                .first()
            )
            if customer is None:
                raise
        else:
            return customer

    fields = apply_customer_profile(
        customer,
        first_name=first_name,
        last_name=last_name,
        username=username,
    )
    if fields:
        customer.save(update_fields=fields)
        if "username" in fields:
            from .store_notify_services import sync_store_notify_username_from_customer

            sync_store_notify_username_from_customer(store, customer)
    return customer
