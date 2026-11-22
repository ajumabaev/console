"""StoreCustomer moderation gates for public storefront (frozen / blocked)."""

from __future__ import annotations

from typing import Literal

from .exceptions import ClientError
from .models import Store, StoreCustomer

AccessMode = Literal["any", "read", "mutate"]


def customer_access_status(customer: StoreCustomer) -> str:
    if customer.is_blocked:
        return "blocked"
    if customer.is_frozen:
        return "frozen"
    return "active"


def optional_customer_from_init(store: Store, telegram_init_data: str | None) -> StoreCustomer | None:
    """Resolve store customer from Telegram initData when present."""
    from .public_storefront_services import _soft_telegram_user
    from .customer_telegram import sync_customer_from_telegram

    init = (telegram_init_data or "").strip()
    if not init:
        return None
    tg_user = _soft_telegram_user(store, init)
    if tg_user is None:
        return None
    return sync_customer_from_telegram(store, tg_user)


def enforce_customer_access(customer: StoreCustomer, *, mode: AccessMode) -> None:
    """
    blocked: any identified request is rejected.
    frozen: mutate (cart/checkout/orders/activity POST) rejected; read allowed.
    """
    if customer.is_blocked:
        raise ClientError("CUSTOMER_BLOCKED", "Customer account is blocked", 403)
    if customer.is_frozen and mode == "mutate":
        raise ClientError("CUSTOMER_FROZEN", "Customer account is frozen", 403)


def gate_public_store_customer(
    slug: str,
    telegram_init_data: str | None,
    *,
    mode: AccessMode,
) -> None:
    """Skip when initData absent (anonymous guest)."""
    from .public_storefront_services import resolve_public_store

    init = (telegram_init_data or "").strip()
    if not init:
        return
    store = resolve_public_store(slug)
    customer = optional_customer_from_init(store, init)
    if customer is not None:
        enforce_customer_access(customer, mode=mode)