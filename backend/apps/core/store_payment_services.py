"""Store payout card (payment method) for market setup."""

from __future__ import annotations

import re
from typing import Any

from django.db import transaction

from .crypto import encrypt_text
from .exceptions import ClientError
from .models import Store
from .store_setup_services import serialize_market_setup, serialize_payment_method

_DIGITS_RE = re.compile(r"\D+")


def detect_card_brand(digits: str) -> str:
    if digits.startswith("8600"):
        return "uzcard"
    if digits.startswith("9860"):
        return "humo"
    return "unknown"


def normalize_card_number(card_number: str) -> str:
    digits = _DIGITS_RE.sub("", card_number or "")
    if len(digits) < 16 or len(digits) > 19:
        raise ClientError(
            "VALIDATION_ERROR",
            "Card number must contain 16–19 digits",
            422,
        )
    if not digits.isdigit():
        raise ClientError("VALIDATION_ERROR", "Card number must be digits only", 422)
    return digits


def save_store_payment_method(
    store: Store,
    *,
    user_id: int,
    card_number: str,
    holder_first_name: str,
    holder_last_name: str,
) -> dict[str, Any]:
    digits = normalize_card_number(card_number)
    first = (holder_first_name or "").strip()
    last = (holder_last_name or "").strip()
    if not first:
        raise ClientError("VALIDATION_ERROR", "Holder first name is required", 422)
    if not last:
        raise ClientError("VALIDATION_ERROR", "Holder last name is required", 422)

    brand = detect_card_brand(digits)
    encrypted = encrypt_text(digits)

    with transaction.atomic():
        locked = Store.objects.select_for_update().get(pk=store.pk)
        locked.payout_card_encrypted = encrypted
        locked.payout_card_last4 = digits[-4:]
        locked.payout_card_brand = brand[:16]
        locked.payout_holder_first_name = first[:64]
        locked.payout_holder_last_name = last[:64]
        locked.setup_completed = True
        locked.save(
            update_fields=[
                "payout_card_encrypted",
                "payout_card_last4",
                "payout_card_brand",
                "payout_holder_first_name",
                "payout_holder_last_name",
                "setup_completed",
                "updated_at",
            ]
        )

    from .services import invalidate_user_read_cache

    invalidate_user_read_cache(user_id)
    store = Store.objects.select_related("bot").get(pk=store.pk)
    payment = serialize_payment_method(store)
    return {
        "has_payment_method": payment is not None,
        "payment_method": payment,
        "market_setup": serialize_market_setup(store),
    }
