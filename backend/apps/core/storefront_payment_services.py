"""Storefront Click/Payme checkout payments (order after settle)."""

from __future__ import annotations

import logging
from decimal import Decimal
from typing import Any
from uuid import UUID

from django.conf import settings
from django.db import transaction
from .exceptions import ClientError
from .models import Order, Store, StorefrontPayment
from .money import money_str
from .payment_methods import METHOD_CLICK, METHOD_PAYME, inpay_configured, method_available
from .public_storefront_services import (
    _empty_cart_state,
    _open_cart_state,
    _product_is_sellable,
    _save_cart_state,
    place_public_order,
    resolve_public_store,
)
from .store_delivery_services import store_shipping_amount

logger = logging.getLogger(__name__)

METHOD_CARD = "card"

ZERO = Decimal("0.00")
PAY_IDEM_TTL_SEC = 60 * 60 * 24


def storefront_payment_methods_config(store: Store) -> list[dict[str, Any]]:
    """Card from store payout; Click/Payme when platform inPAY is configured for the merchant."""
    from .providers import inpay
    from .store_setup_services import serialize_payment_method

    card_available = serialize_payment_method(store) is not None
    click_available = False
    payme_available = False
    click_degraded = False
    payme_degraded = False

    if inpay_configured():
        merchant = inpay.fetch_merchant()
        click_on, payme_on = inpay._methods_from_merchant(merchant)
        click_available = click_on and method_available(METHOD_CLICK)
        payme_available = payme_on and method_available(METHOD_PAYME)
        probe = inpay.get_cached_probe()
        if isinstance(probe, dict) and not probe.get("ok"):
            if click_available:
                click_degraded = True
            if payme_available:
                payme_degraded = True

    return [
        {"id": "card", "available": card_available},
        {
            "id": METHOD_CLICK,
            "available": click_available,
            "degraded": click_degraded,
        },
        {
            "id": METHOD_PAYME,
            "available": payme_available,
            "degraded": payme_degraded,
        },
    ]


def _callback_url() -> str:
    origin = (getattr(settings, "PUBLIC_ORIGIN", "") or "").rstrip("/")
    return f"{origin}/api/public/payments/inpay/webhook"


def _cart_lines_for_pay(store: Store, state: dict[str, Any]) -> tuple[list[dict[str, Any]], Decimal]:
    from .models import Product

    product_ids = [int(row["product_id"]) for row in state["items"]]
    products = {
        p.id: p
        for p in Product.objects.filter(store_id=store.id, id__in=product_ids)
        .select_related("category", "cover")
        .order_by("id")
    }
    order_items: list[dict[str, Any]] = []
    subtotal = ZERO
    for row in state["items"]:
        product = products.get(int(row["product_id"]))
        if not _product_is_sellable(product):
            continue
        assert product is not None
        qty = min(int(row["quantity"]), int(product.stock))
        if qty < 1:
            continue
        order_items.append({"product_id": product.id, "quantity": qty})
        subtotal += (product.price * qty).quantize(Decimal("0.01"))
    if not order_items:
        raise ClientError("CART_EMPTY", "Cart has no available items", 400)
    return order_items, subtotal


def serialize_storefront_payment(payment: StorefrontPayment) -> dict[str, Any]:
    return {
        "id": str(payment.id),
        "status": payment.status,
        "amount": money_str(payment.amount),
        "currency": payment.currency,
        "order_id": str(payment.order_id) if payment.order_id else "",
        "pay_url": payment.pay_url or "",
        "method": payment.method or "",
        "payment_id": str(payment.id),
    }


@transaction.atomic
def start_storefront_checkout_payment(
    slug: str,
    *,
    session_key: str,
    shipping: dict[str, Any] | None,
    idempotency_key: str,
    method: str,
    telegram_init_data: str | None = None,
    currency: str | None = None,
) -> tuple[dict[str, Any], str]:
    from .store_customer_access import gate_public_store_customer

    gate_public_store_customer(slug, telegram_init_data, mode="mutate")
    store = resolve_public_store(slug)
    method_key = (method or "").strip().lower()
    if not method_available(method_key):
        raise ClientError("PAYMENT_UNAVAILABLE", "Payment method is not available", 400)
    if not inpay_configured():
        raise ClientError("PAYMENT_UNAVAILABLE", "Payments are not configured", 503)

    state, key, customer_id = _open_cart_state(
        store,
        session_key=session_key,
        telegram_init_data=telegram_init_data,
        currency=currency,
    )
    idem = (idempotency_key or "").strip()
    if len(idem) < 8:
        raise ClientError("VALIDATION_ERROR", "idempotency_key is required", 422)

    existing = (
        StorefrontPayment.objects.select_for_update()
        .filter(store_id=store.id, idempotency_key=idem)
        .first()
    )
    if existing is not None:
        if existing.status == StorefrontPayment.Status.SUCCEEDED and existing.order_id:
            return {
                **serialize_storefront_payment(existing),
                "already_paid": True,
                "order_id": str(existing.order_id),
            }, key
        if existing.status == StorefrontPayment.Status.PENDING and existing.pay_url:
            return {**serialize_storefront_payment(existing), "already_paid": False}, key

    ship = shipping if isinstance(shipping, dict) else {}
    display_name = str(ship.get("full_name") or "").strip()
    phone = str(ship.get("phone") or "").strip()
    if not display_name:
        raise ClientError("NAME_REQUIRED", "First name is required", 400)
    if not phone:
        raise ClientError("CONTACT_REQUIRED", "Phone is required", 400)
    if not state["items"]:
        raise ClientError("CART_EMPTY", "Cart is empty", 400)

    order_items, subtotal = _cart_lines_for_pay(store, state)
    method_ship = str(
        ship.get("method") or ship.get("delivery_method") or ship.get("type") or ""
    ).strip().lower()
    delivery_cost = (
        store_shipping_amount(store)
        if method_ship in {"courier", "delivery", "standard"}
        else ZERO
    )
    total = (subtotal + delivery_cost).quantize(Decimal("0.01"))
    amount_uzs = int(total)
    if amount_uzs < 1000:
        raise ClientError("AMOUNT_TOO_LOW", "Minimum amount for Click/Payme is 1000 UZS", 400)

    payment = StorefrontPayment.objects.create(
        store=store,
        status=StorefrontPayment.Status.PENDING,
        amount=total,
        currency=(store.currency or "UZS").upper(),
        method=method_key,
        idempotency_key=idem,
        metadata={
            "shipping": ship,
            "items": order_items,
            "display_name": display_name,
            "phone": phone,
            "email": str(ship.get("email") or "").strip(),
            "session_key": key,
            "customer_id": customer_id,
            "telegram_init_data": (telegram_init_data or "")[:4000],
        },
    )

    from .providers import inpay

    order_ref = f"sb-pay-{payment.id}"
    result = inpay.create_payment(
        amount_uzs=amount_uzs,
        payment_method=method_key,
        callback_url=_callback_url(),
        description=f"{store.name} order"[:200],
        order_id=order_ref,
    )
    provider_ref = str(result.get("provider_ref") or "")[:128]
    pay_url = str(result.get("pay_url") or "")
    if not pay_url:
        payment.status = StorefrontPayment.Status.FAILED
        payment.save(update_fields=["status", "updated_at"])
        raise ClientError("PAYMENT_UNAVAILABLE", "inPAY did not return a pay URL", 503)

    payment.provider_ref = provider_ref
    payment.pay_url = pay_url
    payment.save(update_fields=["provider_ref", "pay_url", "updated_at"])

    return {**serialize_storefront_payment(payment), "already_paid": False}, key


def get_storefront_payment(slug: str, payment_id: str) -> dict[str, Any]:
    store = resolve_public_store(slug)
    try:
        pid = UUID(str(payment_id).strip())
    except (TypeError, ValueError) as exc:
        raise ClientError("PAYMENT_NOT_FOUND", "Payment not found", 404) from exc
    payment = StorefrontPayment.objects.filter(store_id=store.id, pk=pid).first()
    if payment is None:
        raise ClientError("PAYMENT_NOT_FOUND", "Payment not found", 404)
    if payment.status == StorefrontPayment.Status.PENDING and payment.provider_ref:
        settled = settle_storefront_payment(payment, metadata={"inpay_poll": True})
        if settled is not None:
            payment = settled
    return serialize_storefront_payment(payment)


@transaction.atomic
def settle_storefront_payment(
    payment: StorefrontPayment,
    *,
    metadata: dict[str, Any] | None = None,
) -> StorefrontPayment | None:
    locked = (
        StorefrontPayment.objects.select_for_update()
        .filter(pk=payment.pk)
        .select_related("store", "order")
        .first()
    )
    if locked is None:
        return None
    if locked.status == StorefrontPayment.Status.SUCCEEDED and locked.order_id:
        return locked

    from .providers import inpay

    order_ref = f"sb-pay-{locked.id}"
    remote = inpay.remote_paid_payload(locked.provider_ref or "", order_ref, str(locked.id))
    meta = metadata if isinstance(metadata, dict) else {}
    if remote is None:
        if meta.get("inpay_poll"):
            return None
        if not meta.get("inpay_webhook_verified"):
            return None

    snap = locked.metadata if isinstance(locked.metadata, dict) else {}
    items = snap.get("items") if isinstance(snap.get("items"), list) else []
    ship = snap.get("shipping") if isinstance(snap.get("shipping"), dict) else {}
    if not items:
        logger.warning("storefront_payment_missing_items id=%s", locked.id)
        locked.status = StorefrontPayment.Status.FAILED
        locked.save(update_fields=["status", "updated_at"])
        return locked

    order_payload = place_public_order(
        locked.store.slug,
        customer={
            "display_name": str(snap.get("display_name") or ""),
            "phone": str(snap.get("phone") or ""),
            "email": str(snap.get("email") or ""),
            "telegram_id": None,
        },
        items=[{"product_id": int(i["product_id"]), "quantity": int(i["quantity"])} for i in items],
        telegram_init_data=str(snap.get("telegram_init_data") or "") or None,
        shipping=ship,
        payment_settled=True,
    )
    order = Order.objects.select_for_update().filter(pk=int(order_payload["id"])).first()
    if order is None:
        return None
    order.status = Order.Status.PAID
    order.save(update_fields=["status", "updated_at"])

    locked.status = StorefrontPayment.Status.SUCCEEDED
    locked.order = order
    locked.save(update_fields=["status", "order", "updated_at"])

    session_key = str(snap.get("session_key") or "")
    customer_id = snap.get("customer_id")
    try:
        cid = int(customer_id) if customer_id is not None else None
    except (TypeError, ValueError):
        cid = None
    clear_state = _empty_cart_state(currency=locked.store.currency or "UZS")
    if session_key or cid:
        _save_cart_state(
            locked.store.id,
            clear_state,
            session_key=session_key,
            customer_id=cid,
        )

    return locked


def settle_storefront_payment_by_ref(provider_ref: str, *, metadata: dict | None = None) -> StorefrontPayment | None:
    cleaned = (provider_ref or "").strip()
    if not cleaned:
        return None
    payment = StorefrontPayment.objects.filter(provider_ref=cleaned).order_by("-created_at").first()
    if payment is None and cleaned.startswith("sb-pay-"):
        try:
            payment = StorefrontPayment.objects.filter(pk=UUID(cleaned[7:])).first()
        except (TypeError, ValueError):
            payment = None
    if payment is None:
        return None
    return settle_storefront_payment(payment, metadata=metadata)


def _payout_card_digits(store: Store) -> str:
    from .crypto import decrypt_text
    from .store_setup_services import serialize_payment_method

    if serialize_payment_method(store) is None:
        raise ClientError("PAYMENT_UNAVAILABLE", "Card payment is not available", 400)
    encrypted = (store.payout_card_encrypted or "").strip()
    if not encrypted:
        raise ClientError("PAYMENT_UNAVAILABLE", "Card payment is not available", 400)
    digits = decrypt_text(encrypted)
    if not digits:
        raise ClientError("DECRYPT_FAILED", "Unable to read payout card", 500)
    return digits


def serialize_storefront_card_payment(payment: StorefrontPayment, store: Store) -> dict[str, Any]:
    digits = _payout_card_digits(store)
    holder = " ".join(
        p
        for p in (
            (store.payout_holder_first_name or "").strip(),
            (store.payout_holder_last_name or "").strip(),
        )
        if p
    )
    return {
        **serialize_storefront_payment(payment),
        "card": {
            "number": digits,
            "holder_name": holder,
            "brand": (store.payout_card_brand or "").strip() or "unknown",
        },
    }


@transaction.atomic
def start_storefront_card_checkout(
    slug: str,
    *,
    session_key: str,
    shipping: dict[str, Any] | None,
    idempotency_key: str,
    telegram_init_data: str | None = None,
    currency: str | None = None,
) -> tuple[dict[str, Any], str]:
    from .store_customer_access import gate_public_store_customer

    gate_public_store_customer(slug, telegram_init_data, mode="mutate")
    store = resolve_public_store(slug)
    _payout_card_digits(store)

    state, key, customer_id = _open_cart_state(
        store,
        session_key=session_key,
        telegram_init_data=telegram_init_data,
        currency=currency,
    )
    idem = (idempotency_key or "").strip()
    if len(idem) < 8:
        raise ClientError("VALIDATION_ERROR", "idempotency_key is required", 422)

    existing = (
        StorefrontPayment.objects.select_for_update()
        .filter(store_id=store.id, idempotency_key=idem, method=METHOD_CARD)
        .first()
    )
    if existing is not None:
        if existing.status == StorefrontPayment.Status.SUCCEEDED and existing.order_id:
            return {
                **serialize_storefront_card_payment(existing, store),
                "already_paid": True,
                "order_id": str(existing.order_id),
            }, key
        if existing.status == StorefrontPayment.Status.PENDING:
            return {
                **serialize_storefront_card_payment(existing, store),
                "already_paid": False,
            }, key

    ship = shipping if isinstance(shipping, dict) else {}
    display_name = str(ship.get("full_name") or "").strip()
    phone = str(ship.get("phone") or "").strip()
    if not display_name:
        raise ClientError("NAME_REQUIRED", "First name is required", 400)
    if not phone:
        raise ClientError("CONTACT_REQUIRED", "Phone is required", 400)
    if not state["items"]:
        raise ClientError("CART_EMPTY", "Cart is empty", 400)

    order_items, subtotal = _cart_lines_for_pay(store, state)
    method_ship = str(
        ship.get("method") or ship.get("delivery_method") or ship.get("type") or ""
    ).strip().lower()
    delivery_cost = (
        store_shipping_amount(store)
        if method_ship in {"courier", "delivery", "standard"}
        else ZERO
    )
    total = (subtotal + delivery_cost).quantize(Decimal("0.01"))

    payment = StorefrontPayment.objects.create(
        store=store,
        status=StorefrontPayment.Status.PENDING,
        amount=total,
        currency=(store.currency or "UZS").upper(),
        method=METHOD_CARD,
        idempotency_key=idem,
        metadata={
            "shipping": ship,
            "items": order_items,
            "display_name": display_name,
            "phone": phone,
            "email": str(ship.get("email") or "").strip(),
            "session_key": key,
            "customer_id": customer_id,
            "telegram_init_data": (telegram_init_data or "")[:4000],
        },
    )
    return {
        **serialize_storefront_card_payment(payment, store),
        "already_paid": False,
    }, key


def get_storefront_card_checkout(slug: str, payment_id: str) -> dict[str, Any]:
    store = resolve_public_store(slug)
    try:
        pid = UUID(str(payment_id).strip())
    except (TypeError, ValueError) as exc:
        raise ClientError("PAYMENT_NOT_FOUND", "Payment not found", 404) from exc
    payment = StorefrontPayment.objects.filter(
        store_id=store.id, pk=pid, method=METHOD_CARD
    ).first()
    if payment is None:
        raise ClientError("PAYMENT_NOT_FOUND", "Payment not found", 404)
    if payment.status == StorefrontPayment.Status.SUCCEEDED and payment.order_id:
        return {
            **serialize_storefront_card_payment(payment, store),
            "already_paid": True,
            "order_id": str(payment.order_id),
        }
    return {
        **serialize_storefront_card_payment(payment, store),
        "already_paid": False,
    }


def _save_card_receipt(store_id: int, payment_id: UUID, upload) -> str:
    from django.core.files.base import ContentFile

    from .storage_access import get_private_storage

    storage = get_private_storage()

    content_type = str(getattr(upload, "content_type", "") or "").lower()
    if content_type and not content_type.startswith("image/"):
        raise ClientError("VALIDATION_ERROR", "Receipt must be an image", 422)
    raw = upload.read() if hasattr(upload, "read") else b""
    if hasattr(upload, "seek"):
        upload.seek(0)
    if len(raw) > 6 * 1024 * 1024:
        raise ClientError("VALIDATION_ERROR", "Image is too large", 422)
    if len(raw) < 64:
        raise ClientError("VALIDATION_ERROR", "Image is too small", 422)
    ext = ".jpg"
    if "png" in content_type:
        ext = ".png"
    elif "webp" in content_type:
        ext = ".webp"
    elif "jpeg" in content_type or "jpg" in content_type:
        ext = ".jpg"
    path = f"storebox/receipts/{store_id}/{payment_id}{ext}"
    if storage.exists(path):
        storage.delete(path)
    storage.save(path, ContentFile(raw))
    return path


@transaction.atomic
def confirm_storefront_card_checkout(
    slug: str,
    payment_id: str,
    *,
    receipt_upload,
    telegram_init_data: str | None = None,
) -> dict[str, Any]:
    from .public_storefront_services import serialize_market_order
    from .store_customer_access import gate_public_store_customer

    gate_public_store_customer(slug, telegram_init_data, mode="mutate")
    store = resolve_public_store(slug)
    try:
        pid = UUID(str(payment_id).strip())
    except (TypeError, ValueError) as exc:
        raise ClientError("PAYMENT_NOT_FOUND", "Payment not found", 404) from exc

    payment = (
        StorefrontPayment.objects.select_for_update()
        .filter(store_id=store.id, pk=pid, method=METHOD_CARD)
        .first()
    )
    if payment is None:
        raise ClientError("PAYMENT_NOT_FOUND", "Payment not found", 404)
    if payment.status == StorefrontPayment.Status.SUCCEEDED and payment.order_id:
        order = Order.objects.filter(pk=payment.order_id).first()
        if order is not None:
            return serialize_market_order(order, detail=True)
        raise ClientError("ORDER_NOT_FOUND", "Order not found", 404)
    if payment.status != StorefrontPayment.Status.PENDING:
        raise ClientError("PAYMENT_INVALID", "Payment is no longer pending", 422)
    if receipt_upload is None:
        raise ClientError("RECEIPT_REQUIRED", "Payment receipt photo is required", 400)

    receipt_path = _save_card_receipt(store.id, payment.pk, receipt_upload)
    snap = payment.metadata if isinstance(payment.metadata, dict) else {}
    items = snap.get("items") if isinstance(snap.get("items"), list) else []
    ship = snap.get("shipping") if isinstance(snap.get("shipping"), dict) else {}
    if not items:
        raise ClientError("CART_EMPTY", "Cart is empty", 400)

    order_payload = place_public_order(
        store.slug,
        customer={
            "display_name": str(snap.get("display_name") or ""),
            "phone": str(snap.get("phone") or ""),
            "email": str(snap.get("email") or ""),
            "telegram_id": None,
        },
        items=[
            {"product_id": int(i["product_id"]), "quantity": int(i["quantity"])} for i in items
        ],
        telegram_init_data=telegram_init_data or str(snap.get("telegram_init_data") or "") or None,
        shipping=ship,
        payment_settled=True,
    )
    order = Order.objects.select_for_update().filter(pk=int(order_payload["id"])).first()
    if order is None:
        raise ClientError("ORDER_NOT_FOUND", "Order not found", 404)

    meta = dict(snap)
    meta["receipt_path"] = receipt_path
    payment.metadata = meta
    payment.status = StorefrontPayment.Status.SUCCEEDED
    payment.order = order
    payment.save(update_fields=["metadata", "status", "order", "updated_at"])

    session_key = str(snap.get("session_key") or "")
    customer_id = snap.get("customer_id")
    try:
        cid = int(customer_id) if customer_id is not None else None
    except (TypeError, ValueError):
        cid = None
    clear_state = _empty_cart_state(currency=store.currency or "UZS")
    if session_key or cid:
        _save_cart_state(
            store.id,
            clear_state,
            session_key=session_key,
            customer_id=cid,
        )

    return serialize_market_order(order, detail=True)
