"""Store courier delivery settings (Tashkent flat fee / free)."""

from __future__ import annotations

from decimal import Decimal, InvalidOperation
from typing import Any

from django.db import transaction

from .exceptions import ClientError
from .models import Store
from .money import ZERO, MONEY_QUANT, money_str
from .store_setup_services import serialize_market_setup


def serialize_delivery_settings(store: Store | None) -> dict[str, Any]:
    if store is None:
        return {"free": True, "price": "0"}
    free = bool(store.delivery_free)
    price = store.delivery_price if store.delivery_price is not None else ZERO
    return {
        "free": free,
        "price": money_str(price),
    }


def store_shipping_amount(store: Store) -> Decimal:
    """Flat courier fee for cart / orders (0 when free delivery is on)."""
    if bool(store.delivery_free):
        return ZERO
    amount = store.delivery_price if store.delivery_price is not None else ZERO
    if amount < ZERO:
        return ZERO
    return amount.quantize(MONEY_QUANT)


def save_store_delivery_settings(
    store: Store,
    *,
    user_id: int,
    free: bool,
    price: str | int | float | Decimal | None = None,
) -> dict[str, Any]:
    is_free = bool(free)
    amount = ZERO
    if not is_free:
        raw = "" if price is None else str(price).strip().replace(" ", "").replace(",", "")
        if not raw:
            raise ClientError("VALIDATION_ERROR", "Delivery price is required", 422)
        try:
            amount = Decimal(raw)
        except (InvalidOperation, ValueError) as exc:
            raise ClientError("VALIDATION_ERROR", "Enter a valid delivery price", 422) from exc
        if amount < ZERO:
            raise ClientError("VALIDATION_ERROR", "Delivery price cannot be negative", 422)
        # UZS whole sums — reject fractional tiyin noise from the dashboard digits input.
        if amount != amount.to_integral_value():
            raise ClientError("VALIDATION_ERROR", "Enter a whole-number price", 422)
        amount = amount.quantize(MONEY_QUANT)

    with transaction.atomic():
        locked = Store.objects.select_for_update().get(pk=store.pk)
        locked.delivery_free = is_free
        locked.delivery_price = amount if not is_free else ZERO
        locked.save(update_fields=["delivery_free", "delivery_price", "updated_at"])

    from .services import invalidate_user_read_cache

    invalidate_user_read_cache(user_id)
    store = Store.objects.get(pk=store.pk)
    delivery = serialize_delivery_settings(store)
    return {
        "delivery": delivery,
        "market_setup": serialize_market_setup(store),
    }
