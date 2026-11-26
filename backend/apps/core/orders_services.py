"""Orders, customers, and dashboard overview services."""

from __future__ import annotations

import logging
from datetime import timedelta
from decimal import Decimal
from typing import Any

from django.db import transaction
from zoneinfo import ZoneInfo
from django.db.models import Count, Exists, Max, OuterRef, Prefetch, Q, Sum
from django.db.models.functions import Coalesce

from .customer_telegram import (
    apply_customer_profile,
    compose_display_name,
    normalize_tg_username,
    split_display_name,
)
from .exceptions import ClientError

logger = logging.getLogger(__name__)
from .media_derivatives import variant_urls_for_stored_url
from .media_services import product_cover_url
from .models import (
    CustomerActivity,
    Order,
    OrderItem,
    OrderStatusEvent,
    Product,
    Store,
    StoreBot,
    StoreCustomer,
    StoreMembership,
    StorefrontPayment,
    User,
)

# Customer LTV: paid storefront checkouts, or legacy rows without payment session.
_CUSTOMER_LEGACY_PURCHASE_STATUSES = frozenset(
    {Order.Status.COMPLETED, Order.Status.PAID}
)
from .money import ZERO, money_str
from .notification_services import notify_new_customer, notify_new_order
from .pagination import list_envelope, paginate_queryset
from .period import (
    analytics_period_bounds,
    iso_dt,
    period_filter_bounds,
    pct_delta,
    reporting_day_comparison_bounds,
    utc_now,
)
from .public_refs import next_order_number, normalize_legacy_order_numbers


def customer_access_status(customer: StoreCustomer) -> str:
    """Account moderation state for dashboard — not order activity segment."""
    if customer.is_blocked:
        return "blocked"
    if customer.is_frozen:
        return "frozen"
    return "active"


def _order_customer_name(order: Order) -> str:
    snap = (order.customer_display_name or "").strip()
    if snap:
        return snap
    customer = getattr(order, "customer", None)
    if customer is not None:
        return (getattr(customer, "display_name", None) or "").strip()
    return ""


def _order_customer_username(order: Order) -> str:
    snap = (order.customer_username or "").strip()
    if snap:
        return snap
    customer = getattr(order, "customer", None)
    if customer is not None:
        return (getattr(customer, "username", None) or "").strip()
    return ""


def _order_customer_phone(order: Order) -> str | None:
    phone = (order.customer_phone or "").strip()
    if not phone:
        customer = getattr(order, "customer", None)
        if customer is not None:
            phone = (getattr(customer, "phone", None) or "").strip()
    return phone or None


def _item_sku(item: OrderItem) -> str | None:
    # Snapshot only — never read live Product.sku after create.
    sku = (item.sku or "").strip()
    return sku or None


def serialize_order_list(order: Order) -> dict[str, Any]:
    products = [
        {
            "name": item.name,
            "qty": item.quantity,
            "tone": item.tone or None,
            "image_url": (item.image_url or "").strip() or None,
            "image_variants": variant_urls_for_stored_url(item.image_url) or None,
        }
        for item in order.items.all()
    ]
    return {
        "id": order.id,
        "number": order.number,
        "customer_name": _order_customer_name(order),
        "customer_username": _order_customer_username(order),
        "total": money_str(order.total),
        "status": order.status,
        "created_at": iso_dt(order.created_at),
        "products": products,
    }


def _actor_display_name(user: User | None) -> str:
    if user is None:
        return ""
    name = " ".join(part for part in (user.first_name, user.last_name) if part).strip()
    return (name or user.phone or str(user.pk))[:200]


def _membership_role(store: Store, user: User | None) -> str:
    if user is None:
        return ""
    membership = (
        StoreMembership.objects.filter(store_id=store.id, user_id=user.id, is_active=True)
        .only("role")
        .first()
    )
    return (membership.role if membership is not None else "")[:32]


def _receipt_on_storage(receipt_path: str) -> bool:
    from .storage_access import get_private_storage

    path = (receipt_path or "").strip()
    if not path:
        return False
    try:
        return bool(get_private_storage().exists(path))
    except Exception:
        return False


def _receipt_accessible_for_store(
    receipt_path: str,
    content_type: str | None,
) -> tuple[bool, str | None]:
    from .payment_receipt_upload import (
        read_receipt_access_probe,
        receipt_may_be_served,
        sniff_receipt_mime,
    )

    probed = read_receipt_access_probe(receipt_path)
    if probed is None:
        return False, None
    head, size = probed
    if not receipt_may_be_served(receipt_path, content_type, head, file_size=size):
        return False, None
    return True, sniff_receipt_mime(head)


def _serialize_order_payment(order: Order) -> dict[str, Any] | None:
    payment = (
        StorefrontPayment.objects.filter(order_id=order.id)
        .order_by("-created_at")
        .first()
    )
    if payment is None:
        return None
    meta = payment.metadata if isinstance(payment.metadata, dict) else {}
    from .payment_receipt_upload import receipt_is_previewable

    receipt_path = str(meta.get("receipt_path") or "").strip()
    receipt_content_type = str(meta.get("receipt_content_type") or "").strip() or None
    has_receipt, sniffed = _receipt_accessible_for_store(
        receipt_path,
        receipt_content_type,
    )
    provider_ref = (payment.provider_ref or "").strip() or None
    return {
        "status": payment.status,
        "method": (payment.method or "").strip() or None,
        "amount": money_str(payment.amount),
        "currency": payment.currency,
        "paid_at": iso_dt(payment.updated_at),
        "reference": provider_ref or str(payment.pk),
        "has_receipt": has_receipt,
        "receipt_previewable": receipt_is_previewable(
            receipt_content_type,
            receipt_path,
            sniffed=sniffed,
        )
        if has_receipt
        else False,
    }


def serialize_order_detail(order: Order) -> dict[str, Any]:
    from .delivery_address_snapshot import delivery_map_url

    meta = order.delivery_address_meta if isinstance(order.delivery_address_meta, dict) else {}
    details = dict(meta) if meta else None
    map_url = delivery_map_url(meta) if meta else None
    return {
        "id": order.id,
        "number": order.number,
        "status": order.status,
        "currency": order.currency,
        "total": money_str(order.total),
        "created_at": iso_dt(order.created_at),
        "updated_at": iso_dt(order.updated_at),
        "customer": {
            "id": order.customer_id,
            "display_name": _order_customer_name(order),
            "username": _order_customer_username(order),
            "phone": _order_customer_phone(order),
            "email": (order.customer_email or "").strip() or None,
        },
        "delivery": {
            "method": (order.delivery_method or "").strip() or None,
            "address": (order.delivery_address or "").strip() or None,
            "address_details": details,
            "map_url": map_url,
            "cost": money_str(order.delivery_cost),
            "cost_unknown": bool(order.delivery_cost_unknown),
            "date": order.delivery_date.isoformat() if order.delivery_date else None,
        },
        "items": [
            {
                "id": item.id,
                "product_id": item.product_id,
                "sku": _item_sku(item),
                "name": item.name,
                "category_id": item.category_id_snapshot,
                "image_url": (item.image_url or "").strip() or None,
                "image_variants": variant_urls_for_stored_url(item.image_url) or None,
                "variant_label": (item.variant_label or "").strip() or None,
                "discount_amount": money_str(item.discount_amount),
                "quantity": item.quantity,
                "unit_price": money_str(item.unit_price),
                "line_total": money_str(item.line_total),
                "tone": item.tone or None,
            }
            for item in order.items.all()
        ],
        "status_events": [
            {
                "from_status": (event.from_status or "").strip() or None,
                "status": event.status,
                "at": iso_dt(event.created_at),
                "comment": (event.comment or "").strip() or None,
                "actor": {
                    "user_id": event.actor_user_id,
                    "display_name": (event.actor_display_name or "").strip() or None,
                    "role": (event.actor_role or "").strip() or None,
                },
            }
            for event in order.status_events.all()
        ],
        "payment": _serialize_order_payment(order),
    }


def _read_private_receipt_bytes(receipt_path: str) -> bytes:
    from .storage_access import get_private_storage

    path = (receipt_path or "").strip()
    if not path:
        raise ClientError("RECEIPT_NOT_FOUND", "Payment receipt not found", 404)
    storage = get_private_storage()
    try:
        if not storage.exists(path):
            raise ClientError("RECEIPT_NOT_FOUND", "Payment receipt not found", 404)
        with storage.open(path, "rb") as handle:
            body = handle.read()
    except ClientError:
        raise
    except FileNotFoundError:
        raise ClientError("RECEIPT_NOT_FOUND", "Payment receipt not found", 404) from None
    except Exception as exc:
        logger.warning(
            "receipt_read_failed path=%s err=%s",
            path,
            str(exc)[:200],
            exc_info=exc,
        )
        raise ClientError("RECEIPT_NOT_FOUND", "Payment receipt not found", 404) from exc
    if len(body) < 64:
        raise ClientError("RECEIPT_NOT_FOUND", "Payment receipt not found", 404)
    return body


def get_order_payment_receipt(store: Store, order_id: int):
    from django.http import HttpResponse

    from config.storage_backends import guess_content_type

    from .payment_receipt_upload import (
        receipt_download_filename,
        receipt_is_previewable,
        receipt_may_be_served,
        sniff_receipt_mime,
    )

    order = _orders_base_qs(store.id).filter(pk=order_id).first()
    if order is None:
        raise ClientError("ORDER_NOT_FOUND", "Order not found", 404)
    payment = (
        StorefrontPayment.objects.filter(store_id=store.id, order_id=order.id)
        .order_by("-created_at")
        .first()
    )
    if payment is None:
        raise ClientError("RECEIPT_NOT_FOUND", "Payment receipt not found", 404)
    meta = payment.metadata if isinstance(payment.metadata, dict) else {}
    receipt_path = str(meta.get("receipt_path") or "").strip()
    body = _read_private_receipt_bytes(receipt_path)
    stored_ct = str(meta.get("receipt_content_type") or "").strip() or None
    if not receipt_may_be_served(
        receipt_path,
        stored_ct,
        body,
        file_size=len(body),
    ):
        raise ClientError("RECEIPT_NOT_FOUND", "Payment receipt not found", 404)
    stored_ct = stored_ct or ""
    content_type = stored_ct or guess_content_type(receipt_path)
    if content_type in ("", "application/octet-stream"):
        sniffed = sniff_receipt_mime(body)
        if sniffed:
            content_type = sniffed
    if not content_type:
        content_type = "application/octet-stream"
    body_sniffed = sniff_receipt_mime(body)
    previewable = receipt_is_previewable(
        content_type,
        receipt_path,
        sniffed=body_sniffed,
    )
    filename = receipt_download_filename(content_type, receipt_path)
    disposition = (
        f'inline; filename="{filename}"'
        if previewable
        else f'attachment; filename="{filename}"'
    )
    response = HttpResponse(body, content_type=content_type)
    response["Cache-Control"] = "private, max-age=3600"
    response["Content-Disposition"] = disposition
    return response


def _record_status_event(
    order: Order,
    status: str,
    *,
    at=None,
    from_status: str = "",
    comment: str = "",
    actor: User | None = None,
    actor_role: str = "",
) -> None:
    event = OrderStatusEvent(
        order=order,
        status=status,
        from_status=(from_status or "")[:16],
        comment=(comment or "")[:255],
        actor_user_id=actor.pk if actor is not None else None,
        actor_display_name=_actor_display_name(actor),
        actor_role=(actor_role or "")[:32],
    )
    if at is not None:
        event.created_at = at
    event.save()


def record_customer_activity(
    store: Store,
    customer: StoreCustomer,
    *,
    kind: str,
    detail: str = "",
    at=None,
) -> None:
    allowed = {choice for choice, _label in CustomerActivity.Kind.choices}
    if kind not in allowed:
        return
    activity = CustomerActivity(
        store=store,
        customer=customer,
        kind=kind,
        detail=(detail or "")[:256],
    )
    if at is not None:
        activity.created_at = at
    activity.save()


def serialize_customer_activity(activity: CustomerActivity) -> dict[str, Any]:
    return {
        "id": activity.id,
        "kind": activity.kind,
        "detail": activity.detail or "",
        "created_at": iso_dt(activity.created_at),
    }


def list_customer_activity(
    store: Store,
    customer_id: int,
    *,
    kind: str | None = None,
    period: str | None = None,
    reporting_tz: ZoneInfo,
    page: int = 1,
    page_size: int = 50,
) -> dict[str, Any]:
    customer = StoreCustomer.objects.filter(store_id=store.id, pk=customer_id).first()
    if customer is None:
        raise ClientError("CUSTOMER_NOT_FOUND", "Customer not found", 404)

    qs = CustomerActivity.objects.filter(store_id=store.id, customer_id=customer.id)
    _period_key, since, until = period_filter_bounds(
        period, tz=reporting_tz, allow_all=True, default="all"
    )
    if since is not None:
        qs = qs.filter(created_at__gte=since)
    if until is not None:
        qs = qs.filter(created_at__lt=until)

    kind_key = (kind or "all").strip().lower()
    allowed = {choice for choice, _label in CustomerActivity.Kind.choices}
    if kind_key in allowed:
        qs = qs.filter(kind=kind_key)
    elif kind_key not in {"", "all"}:
        raise ClientError("VALIDATION_ERROR", "Invalid activity kind", 422)

    qs = qs.order_by("-created_at", "-id")
    items_raw, total, page, page_size = paginate_queryset(qs, page=page, page_size=page_size)
    items = [serialize_customer_activity(row) for row in items_raw]
    return list_envelope(items, total=total, page=page, page_size=page_size)


def _orders_base_qs(store_id: int):
    return (
        Order.objects.filter(store_id=store_id)
        .select_related("customer")
        .prefetch_related(
            Prefetch(
                "items",
                # Snapshot fields only in serialize — no live Product join.
                queryset=OrderItem.objects.order_by("id"),
            ),
            Prefetch(
                "status_events",
                queryset=OrderStatusEvent.objects.order_by("created_at", "id"),
            ),
        )
    )


def list_orders(
    store: Store,
    *,
    q: str | None = None,
    status: str | None = None,
    period: str | None = None,
    customer_id: int | None = None,
    reporting_tz: ZoneInfo,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    normalize_legacy_order_numbers(store)
    qs = _orders_base_qs(store.id)
    _period_key, since, until = period_filter_bounds(
        period, tz=reporting_tz, allow_all=True, default="all"
    )
    if since is not None:
        qs = qs.filter(created_at__gte=since)
    if until is not None:
        qs = qs.filter(created_at__lt=until)

    status_key = (status or "all").strip().lower()
    allowed_status = {choice for choice, _label in Order.Status.choices}
    if status_key in allowed_status:
        qs = qs.filter(status=status_key)
    elif status_key == "processing":
        # Legacy list filter: any active pipeline status.
        qs = qs.filter(
            status__in=[
                Order.Status.NEW,
                Order.Status.CONFIRMED,
                Order.Status.ASSEMBLING,
                Order.Status.DELIVERING,
            ]
        )
    elif status_key not in {"", "all"}:
        raise ClientError("VALIDATION_ERROR", "Invalid status", 422)

    if customer_id is not None:
        qs = qs.filter(customer_id=customer_id)

    if q:
        term = q.strip()
        qs = qs.filter(
            Q(number__icontains=term)
            | Q(customer__display_name__icontains=term)
            | Q(customer__username__icontains=term)
        )

    qs = qs.order_by("-created_at", "-id")
    items_raw, total, page, page_size = paginate_queryset(qs, page=page, page_size=page_size)
    items = [serialize_order_list(o) for o in items_raw]
    return list_envelope(items, total=total, page=page, page_size=page_size)


def get_order(store: Store, order_id: int) -> dict[str, Any]:
    normalize_legacy_order_numbers(store)
    order = _orders_base_qs(store.id).filter(pk=order_id).first()
    if order is None:
        raise ClientError("ORDER_NOT_FOUND", "Order not found", 404)
    return serialize_order_detail(order)


_ORDER_STATUS_TRANSITIONS: dict[str, frozenset[str]] = {
    # Admin cancel: any active stage except completed / already cancelled.
    Order.Status.NEW: frozenset(
        {Order.Status.CONFIRMED, Order.Status.ASSEMBLING, Order.Status.CANCELLED}
    ),
    Order.Status.CONFIRMED: frozenset({Order.Status.ASSEMBLING, Order.Status.CANCELLED}),
    Order.Status.ASSEMBLING: frozenset({Order.Status.DELIVERING, Order.Status.CANCELLED}),
    Order.Status.DELIVERING: frozenset({Order.Status.COMPLETED, Order.Status.CANCELLED}),
}


@transaction.atomic
def update_order_status(
    store: Store,
    order_id: int,
    *,
    status: str,
    actor: User | None = None,
    comment: str = "",
) -> dict[str, Any]:
    allowed = {choice for choice, _label in Order.Status.choices}
    if status not in allowed:
        raise ClientError("VALIDATION_ERROR", "Invalid status", 422)
    order = _orders_base_qs(store.id).select_for_update().filter(pk=order_id).first()
    if order is None:
        raise ClientError("ORDER_NOT_FOUND", "Order not found", 404)
    if order.status != status:
        next_allowed = _ORDER_STATUS_TRANSITIONS.get(order.status, frozenset())
        if status not in next_allowed:
            raise ClientError(
                "INVALID_STATUS_TRANSITION",
                f"Cannot transition from {order.status} to {status}",
                422,
            )
        from_status = order.status
        if (
            from_status == Order.Status.NEW
            and status == Order.Status.ASSEMBLING
        ):
            order.status = Order.Status.CONFIRMED
            order.save(update_fields=["status", "updated_at"])
            _record_status_event(
                order,
                Order.Status.CONFIRMED,
                from_status=from_status,
                comment=comment,
                actor=actor,
                actor_role=_membership_role(store, actor),
            )
            from_status = Order.Status.CONFIRMED
        order.status = status
        order.save(update_fields=["status", "updated_at"])
        _record_status_event(
            order,
            status,
            from_status=from_status,
            comment=comment,
            actor=actor,
            actor_role=_membership_role(store, actor),
        )
    order = _orders_base_qs(store.id).filter(pk=order_id).first()
    assert order is not None
    return serialize_order_detail(order)


def _order_items_subtotal(order: Order) -> Decimal:
    return sum((item.line_total for item in order.items.all()), ZERO)


@transaction.atomic
def update_order_delivery(
    store: Store,
    order_id: int,
    *,
    mode: str,
    price: str = "",
) -> dict[str, Any]:
    """Adjust courier delivery fee on an active order (free / fixed / unknown)."""
    allowed_modes = {"free", "fixed", "unknown"}
    clean_mode = (mode or "").strip().lower()
    if clean_mode not in allowed_modes:
        raise ClientError("VALIDATION_ERROR", "Invalid delivery mode", 422)

    order = (
        _orders_base_qs(store.id)
        .select_for_update()
        .prefetch_related("items")
        .filter(pk=order_id)
        .first()
    )
    if order is None:
        raise ClientError("ORDER_NOT_FOUND", "Order not found", 404)
    if order.status in {Order.Status.CANCELLED, Order.Status.COMPLETED}:
        raise ClientError("ORDER_NOT_EDITABLE", "Order delivery cannot be changed", 422)

    subtotal = _order_items_subtotal(order).quantize(Decimal("0.01"))
    if clean_mode == "unknown":
        order.delivery_cost_unknown = True
        order.delivery_cost = ZERO
    elif clean_mode == "free":
        order.delivery_cost_unknown = False
        order.delivery_cost = ZERO
    else:
        raw = (price or "").replace(",", ".").strip()
        digits = "".join(ch for ch in raw if ch.isdigit() or ch == ".")
        if not digits:
            raise ClientError("VALIDATION_ERROR", "Delivery price is required", 422)
        amount = Decimal(digits).quantize(Decimal("0.01"))
        if amount <= 0:
            raise ClientError("VALIDATION_ERROR", "Delivery price must be positive", 422)
        order.delivery_cost_unknown = False
        order.delivery_cost = amount

    order.total = (subtotal + order.delivery_cost).quantize(Decimal("0.01"))
    order.save(
        update_fields=[
            "delivery_cost",
            "delivery_cost_unknown",
            "total",
            "updated_at",
        ]
    )
    order = _orders_base_qs(store.id).filter(pk=order_id).first()
    assert order is not None
    return serialize_order_detail(order)


# Back-compat alias for storefront imports.
_next_order_number = next_order_number


@transaction.atomic
def create_order(
    store: Store,
    *,
    customer_id: int,
    items: list[dict[str, Any]],
    status: str = Order.Status.NEW,
) -> dict[str, Any]:
    """Create order and emit new_order notifications when prefs allow."""
    if not items:
        raise ClientError("VALIDATION_ERROR", "Order items are required", 422)
    customer = (
        StoreCustomer.objects.select_for_update()
        .filter(store_id=store.id, pk=customer_id)
        .first()
    )
    if customer is None:
        raise ClientError("CUSTOMER_NOT_FOUND", "Customer not found", 404)

    product_ids = [int(row["product_id"]) for row in items if row.get("product_id") is not None]
    products = {
        p.id: p
        for p in Product.objects.select_for_update()
        .select_related("category", "cover")
        .filter(store_id=store.id, id__in=product_ids)
    }

    total = ZERO
    line_rows: list[dict[str, Any]] = []
    for row in items:
        product_id = row.get("product_id")
        qty = int(row.get("quantity") or 0)
        if qty < 1:
            raise ClientError("VALIDATION_ERROR", "quantity must be >= 1", 422)
        product = products.get(int(product_id)) if product_id is not None else None
        if product is None:
            raise ClientError("PRODUCT_NOT_FOUND", "Product not found", 404)
        unit = product.price
        line_total = (unit * qty).quantize(Decimal("0.01"))
        total += line_total
        category = product.category
        line_rows.append(
            {
                "product": product,
                "name": product.name,
                "sku": product.sku or "",
                "category_name": (category.name if category is not None else "") or "",
                "category_id_snapshot": product.category_id,
                "image_url": product_cover_url(product)[:512],
                "variant_label": "",
                "discount_amount": ZERO,
                "quantity": qty,
                "unit_price": unit,
                "line_total": line_total,
                "tone": product.tone or "",
            }
        )

    order = Order.objects.create(
        store=store,
        customer=customer,
        number=next_order_number(store),
        status=status if status in {choice for choice, _label in Order.Status.choices} else Order.Status.NEW,
        currency=store.currency or "UZS",
        total=total,
        customer_display_name=(customer.display_name or "")[:200],
        customer_username=(customer.username or "")[:64],
        customer_phone=(customer.phone or "")[:32],
        customer_email="",
        delivery_method="",
        delivery_address="",
        delivery_cost=ZERO,
        delivery_date=None,
    )
    OrderItem.objects.bulk_create(
        [
            OrderItem(
                order=order,
                product=row["product"],
                name=row["name"],
                sku=row["sku"],
                category_name=row["category_name"],
                category_id_snapshot=row["category_id_snapshot"],
                image_url=row["image_url"],
                variant_label=row["variant_label"],
                discount_amount=row["discount_amount"],
                quantity=row["quantity"],
                unit_price=row["unit_price"],
                line_total=row["line_total"],
                tone=row["tone"],
            )
            for row in line_rows
        ]
    )
    now = utc_now()
    customer.last_order_at = now
    customer.save(update_fields=["last_order_at"])
    _record_status_event(order, Order.Status.NEW, at=now)
    if order.status != Order.Status.NEW:
        _record_status_event(order, order.status, at=now)
    record_customer_activity(
        store,
        customer,
        kind=CustomerActivity.Kind.ORDER_CREATED,
        detail=f"№{order.number}",
        at=now,
    )
    notify_new_order(store, order)
    return get_order(store, order.id)


@transaction.atomic
def create_customer(
    store: Store,
    *,
    display_name: str = "",
    first_name: str = "",
    last_name: str = "",
    username: str = "",
    phone: str = "",
    telegram_id: int | None = None,
) -> dict[str, Any]:
    fn = (first_name or "").strip()
    ln = (last_name or "").strip()
    if not fn:
        fn, ln = split_display_name(display_name)
    if not fn:
        raise ClientError("VALIDATION_ERROR", "first_name is required", 422)
    composed = compose_display_name(fn, ln) or "Customer"
    customer = StoreCustomer.objects.create(
        store=store,
        first_name=fn[:128],
        last_name=ln[:128],
        display_name=composed[:128],
        username=normalize_tg_username(username),
        phone=(phone or "")[:16],
        telegram_id=telegram_id,
    )
    notify_new_customer(store, customer)
    return get_customer(store, customer.id)


def _customer_purchase_orders_q(store_id: int, customer_ids: list[int]):
    """Orders that count toward customer spend (settled payment or legacy completed)."""
    payment_for_order = StorefrontPayment.objects.filter(order_id=OuterRef("pk"))
    settled = StorefrontPayment.objects.filter(
        order_id=OuterRef("pk"),
        status=StorefrontPayment.Status.SUCCEEDED,
    )
    legacy_paid = Q(
        ~Exists(payment_for_order),
        status__in=_CUSTOMER_LEGACY_PURCHASE_STATUSES,
    )
    return Order.objects.filter(
        store_id=store_id,
        customer_id__in=customer_ids,
    ).filter(Q(Exists(settled)) | legacy_paid)


def _customer_aggregates(store_id: int, customer_ids: list[int]) -> dict[int, dict[str, Any]]:
    if not customer_ids:
        return {}
    rows = (
        _customer_purchase_orders_q(store_id, customer_ids)
        .values("customer_id")
        .annotate(
            orders_count=Count("id"),
            total_spent=Coalesce(Sum("total"), Decimal("0")),
            last_purchase_at=Max("created_at"),
        )
    )
    return {
        int(r["customer_id"]): {
            "orders_count": int(r["orders_count"]),
            "total_spent": r["total_spent"] or ZERO,
            "last_purchase_at": r["last_purchase_at"],
        }
        for r in rows
    }


def serialize_customer_list(
    customer: StoreCustomer,
    *,
    orders_count: int,
    total_spent: Decimal,
    last_order_at=None,
) -> dict[str, Any]:
    from . import customer_tracking_services as tracking

    return {
        "id": customer.id,
        "display_name": customer.display_name,
        "username": customer.username or "",
        "orders_count": orders_count,
        "total_spent": money_str(total_spent),
        "last_order_at": iso_dt(last_order_at if last_order_at is not None else customer.last_order_at),
        "created_at": iso_dt(customer.created_at),
        "status": customer_access_status(customer),
        "is_frozen": bool(customer.is_frozen),
        "is_blocked": bool(customer.is_blocked),
        "presence": tracking.customer_presence(customer),
    }


def serialize_customer_detail(
    customer: StoreCustomer,
    *,
    orders_count: int,
    total_spent: Decimal,
    last_order_at=None,
) -> dict[str, Any]:
    from . import customer_tracking_services as tracking

    return {
        "id": customer.id,
        "first_name": customer.first_name or "",
        "last_name": customer.last_name or "",
        "username": customer.username or "",
        "display_name": customer.display_name,
        "phone": customer.phone or None,
        "telegram_id": customer.telegram_id,
        "orders_count": orders_count,
        "total_spent": money_str(total_spent),
        "last_order_at": iso_dt(last_order_at if last_order_at is not None else customer.last_order_at),
        "status": customer_access_status(customer),
        "is_frozen": bool(customer.is_frozen),
        "is_blocked": bool(customer.is_blocked),
        "created_at": iso_dt(customer.created_at),
        "presence": tracking.customer_presence(customer),
        "last_session": tracking.customer_last_session_summary(
            store_id=customer.store_id,
            customer_id=customer.id,
        ),
    }


def list_customers(
    store: Store,
    *,
    q: str | None = None,
    status: str | None = None,
    period: str | None = None,
    reporting_tz: ZoneInfo,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    qs = StoreCustomer.objects.filter(store_id=store.id)
    _period_key, since, until = period_filter_bounds(
        period, tz=reporting_tz, allow_all=True, default="all"
    )
    if since is not None:
        qs = qs.filter(
            Q(last_order_at__gte=since, last_order_at__lt=until)
            | Q(created_at__gte=since, created_at__lt=until)
        )

    if q:
        term = q.strip()
        qs = qs.filter(
            Q(display_name__icontains=term)
            | Q(first_name__icontains=term)
            | Q(last_name__icontains=term)
            | Q(username__icontains=term)
            | Q(phone__icontains=term)
        )

    status_key = (status or "all").strip().lower()
    if status_key not in {"", "all", "active", "frozen", "blocked"}:
        raise ClientError("VALIDATION_ERROR", "Invalid status", 422)

    qs = qs.order_by("-last_order_at", "-id")
    all_ids = list(qs.values_list("id", flat=True))
    aggs = _customer_aggregates(store.id, all_ids)

    filtered: list[StoreCustomer] = []
    customers_by_id = {
        c.id: c
        for c in StoreCustomer.objects.filter(store_id=store.id, id__in=all_ids)
    }
    for cid in all_ids:
        customer = customers_by_id.get(cid)
        if customer is None:
            continue
        st = customer_access_status(customer)
        if status_key in {"", "all"} or st == status_key:
            filtered.append(customer)

    total = len(filtered)
    page = max(1, int(page or 1))
    page_size = min(max(1, int(page_size or 20)), 100)
    offset = (page - 1) * page_size
    page_items = filtered[offset : offset + page_size]
    items = []
    for customer in page_items:
        meta = aggs.get(customer.id, {"orders_count": 0, "total_spent": ZERO, "last_purchase_at": None})
        items.append(
            serialize_customer_list(
                customer,
                orders_count=meta["orders_count"],
                total_spent=meta["total_spent"],
                last_order_at=meta.get("last_purchase_at"),
            )
        )
    return list_envelope(items, total=total, page=page, page_size=page_size)


def get_customer(store: Store, customer_id: int) -> dict[str, Any]:
    customer = StoreCustomer.objects.filter(store_id=store.id, pk=customer_id).first()
    if customer is None:
        raise ClientError("CUSTOMER_NOT_FOUND", "Customer not found", 404)
    aggs = _customer_aggregates(store.id, [customer.id])
    meta = aggs.get(customer.id, {"orders_count": 0, "total_spent": ZERO, "last_purchase_at": None})
    return serialize_customer_detail(
        customer,
        orders_count=meta["orders_count"],
        total_spent=meta["total_spent"],
        last_order_at=meta.get("last_purchase_at"),
    )


@transaction.atomic
def update_customer(store: Store, customer_id: int, data: dict[str, Any]) -> dict[str, Any]:
    """Partial update; only keys present in `data` are applied. Empty username clears."""
    customer = (
        StoreCustomer.objects.select_for_update()
        .filter(store_id=store.id, pk=customer_id)
        .first()
    )
    if customer is None:
        raise ClientError("CUSTOMER_NOT_FOUND", "Customer not found", 404)

    if not data:
        raise ClientError("VALIDATION_ERROR", "No fields to update", 422)

    next_first = customer.first_name
    next_last = customer.last_name
    if "first_name" in data:
        next_first = str(data["first_name"] or "").strip()
        if not next_first:
            raise ClientError("VALIDATION_ERROR", "first_name is required", 422)
    if "last_name" in data:
        next_last = str(data["last_name"] or "").strip()

    username_value: str | None = None
    if "username" in data:
        username_value = normalize_tg_username(
            "" if data["username"] is None else str(data["username"])
        )
        if len(username_value) > 64:
            raise ClientError("VALIDATION_ERROR", "username must be at most 64 characters", 422)

    status_fields: list[str] = []
    if "is_frozen" in data or "is_blocked" in data:
        patch_frozen = bool(data["is_frozen"]) if "is_frozen" in data else None
        patch_blocked = bool(data["is_blocked"]) if "is_blocked" in data else None
        if patch_frozen is True and patch_blocked is True:
            raise ClientError(
                "CUSTOMER_STATUS_CONFLICT",
                "Customer cannot be frozen and blocked at the same time",
                422,
            )
        next_frozen = customer.is_frozen if patch_frozen is None else patch_frozen
        next_blocked = customer.is_blocked if patch_blocked is None else patch_blocked
        if patch_blocked is True:
            next_frozen = False
        if next_frozen and next_blocked:
            raise ClientError(
                "CUSTOMER_BLOCKED",
                "Blocked customer cannot be frozen",
                422,
            )
        if customer.is_frozen != next_frozen:
            customer.is_frozen = next_frozen
            status_fields.append("is_frozen")
        if customer.is_blocked != next_blocked:
            customer.is_blocked = next_blocked
            status_fields.append("is_blocked")

    fields = apply_customer_profile(
        customer,
        first_name=next_first if "first_name" in data else None,
        last_name=next_last if "last_name" in data else None,
        username=username_value if "username" in data else None,
    )
    fields = [*fields, *status_fields]
    if fields:
        customer.save(update_fields=fields)
    return get_customer(store, customer.id)


def _sum_revenue(store_id: int, *, since=None, until=None, status: str | None = Order.Status.COMPLETED) -> Decimal:
    qs = Order.objects.filter(store_id=store_id)
    if status:
        qs = qs.filter(status=status)
    if since is not None:
        qs = qs.filter(created_at__gte=since)
    if until is not None:
        qs = qs.filter(created_at__lt=until)
    return qs.aggregate(s=Coalesce(Sum("total"), Decimal("0")))["s"] or ZERO


def _count_store_visitors(
    store_id: int,
    *,
    since=None,
    until=None,
) -> int:
    """Distinct customers who opened a session or had any activity in the window."""
    if since is None and until is None:
        return 0
    session_q = Q()
    activity_q = Q()
    if since is not None:
        session_q &= Q(sessions__started_at__gte=since)
        activity_q &= Q(activities__created_at__gte=since)
    if until is not None:
        session_q &= Q(sessions__started_at__lt=until)
        activity_q &= Q(activities__created_at__lt=until)
    return (
        StoreCustomer.objects.filter(store_id=store_id)
        .filter(session_q | activity_q)
        .distinct()
        .count()
    )


def _count_distinct_order_customers(
    store_id: int,
    *,
    since=None,
    until=None,
    status: str | None = None,
) -> int:
    qs = Order.objects.filter(store_id=store_id).exclude(customer_id__isnull=True)
    if status:
        qs = qs.filter(status=status)
    if since is not None:
        qs = qs.filter(created_at__gte=since)
    if until is not None:
        qs = qs.filter(created_at__lt=until)
    return qs.values("customer_id").distinct().count()


def _count_orders(
    store_id: int,
    *,
    since=None,
    until=None,
    status: str | None = None,
) -> int:
    qs = Order.objects.filter(store_id=store_id)
    if status:
        qs = qs.filter(status=status)
    if since is not None:
        qs = qs.filter(created_at__gte=since)
    if until is not None:
        qs = qs.filter(created_at__lt=until)
    return qs.count()


def _unique_activity_customers_by_kind(
    store_id: int,
    kinds: list[str],
    *,
    since=None,
    until=None,
) -> dict[str, int]:
    qs = CustomerActivity.objects.filter(store_id=store_id, kind__in=kinds)
    if since is not None:
        qs = qs.filter(created_at__gte=since)
    if until is not None:
        qs = qs.filter(created_at__lt=until)
    rows = qs.values("kind").annotate(n=Count("customer_id", distinct=True))
    return {str(r["kind"]): int(r["n"]) for r in rows}


def _funnel_stage_percent(stage_n: int, base_n: int) -> int:
    if base_n <= 0:
        return 0
    return max(0, min(100, round(100 * stage_n / base_n)))


def _format_conversion_pct(numerator: int, denominator: int) -> tuple[str, Decimal]:
    if denominator <= 0:
        return "0%", Decimal("0")
    conversion_num = (Decimal(numerator) / Decimal(denominator)) * Decimal("100")
    conversion = (
        f"{format(conversion_num.quantize(Decimal('0.1')), 'f').rstrip('0').rstrip('.')}%"
    )
    return conversion, conversion_num


def _conversion_funnel_window(
    store_id: int,
    *,
    since=None,
    until=None,
) -> tuple[str, Decimal, list[dict[str, Any]]]:
    """Calendar-window funnel: visitors → viewed → cart → ordered → completed (unique customers)."""
    visitors_n = _count_store_visitors(store_id, since=since, until=until)

    kinds = [
        CustomerActivity.Kind.PRODUCT_VIEWED,
        CustomerActivity.Kind.CART_ADDED,
    ]
    by_kind = _unique_activity_customers_by_kind(store_id, kinds, since=since, until=until)
    viewed_n = by_kind.get(CustomerActivity.Kind.PRODUCT_VIEWED, 0)
    cart_n = by_kind.get(CustomerActivity.Kind.CART_ADDED, 0)
    ordered_n = _count_distinct_order_customers(store_id, since=since, until=until)
    completed_n = _count_distinct_order_customers(
        store_id,
        since=since,
        until=until,
        status=Order.Status.COMPLETED,
    )

    # Headline: unique completed buyers ÷ today's store visitors.
    conversion, conversion_num = _format_conversion_pct(completed_n, visitors_n)

    funnel_base = visitors_n

    funnel = [
        {
            "key": "visitors",
            "count": visitors_n,
            "percent": 100 if visitors_n > 0 else 0,
        },
        {
            "key": "viewed",
            "count": viewed_n,
            "percent": _funnel_stage_percent(viewed_n, funnel_base),
        },
        {
            "key": "cart",
            "count": cart_n,
            "percent": _funnel_stage_percent(cart_n, funnel_base),
        },
        {
            "key": "ordered",
            "count": ordered_n,
            "percent": _funnel_stage_percent(ordered_n, funnel_base),
        },
        {
            "key": "completed",
            "count": completed_n,
            "percent": _funnel_stage_percent(completed_n, funnel_base),
        },
    ]
    return conversion, conversion_num, funnel


def _cumulative_conversion_num(store_id: int, *, until) -> Decimal:
    """All-time conversion through `until` (completed buyers ÷ visitors) — overview delta baseline."""
    visitors_n = _count_store_visitors(store_id, until=until)
    completed_n = _count_distinct_order_customers(
        store_id,
        until=until,
        status=Order.Status.COMPLETED,
    )
    _, conversion_num = _format_conversion_pct(completed_n, visitors_n)
    return conversion_num


def _sales_chart(
    store_id: int,
    *,
    since,
    until,
    first_day,
    days: int,
    reporting_tz: ZoneInfo,
) -> dict[str, list[str]]:
    from .analytics_services import _series_daily

    labels, values = _series_daily(
        store_id,
        since=since,
        until=until,
        first_day=first_day,
        days=days,
        reporting_tz=reporting_tz,
    )
    return {"labels": labels, "values": values}


def get_overview(
    store: Store,
    *,
    period: str | None = None,
    reporting_tz: ZoneInfo,
) -> dict[str, Any]:
    normalize_legacy_order_numbers(store)
    period_key, since, until, _prev_since, _prev_until, days, first_day = analytics_period_bounds(
        period, tz=reporting_tz
    )

    today_since, today_until, y_since, y_until = reporting_day_comparison_bounds(
        reporting_tz
    )

    # Header KPIs = increments today; % chips = day-over-day change in running totals.
    orders_today = _count_orders(
        store.id,
        since=today_since,
        until=today_until,
        status=Order.Status.COMPLETED,
    )
    orders_total_today = _count_orders(
        store.id, until=today_until, status=Order.Status.COMPLETED
    )
    orders_total_yesterday = _count_orders(
        store.id, until=y_until, status=Order.Status.COMPLETED
    )
    revenue_today = _sum_revenue(store.id, since=today_since, until=today_until)
    revenue_total_today = _sum_revenue(store.id, until=today_until)
    revenue_total_yesterday = _sum_revenue(store.id, until=y_until)
    customers_today = StoreCustomer.objects.filter(
        store_id=store.id, created_at__gte=today_since, created_at__lt=today_until
    ).count()
    customers_total_today = StoreCustomer.objects.filter(
        store_id=store.id, created_at__lt=today_until
    ).count()
    customers_total_yesterday = StoreCustomer.objects.filter(
        store_id=store.id, created_at__lt=y_until
    ).count()

    visitors_today = _count_store_visitors(
        store.id, since=today_since, until=today_until
    )
    visitors_yesterday = _count_store_visitors(
        store.id, since=y_since, until=y_until
    )

    recent = list(_orders_base_qs(store.id).order_by("-created_at", "-id")[:5])
    bot = StoreBot.objects.filter(store_id=store.id).first()

      # Conversion card = calendar today (headline + funnel); sales chart stays on selected period.
    today_conversion, _today_conversion_num, conversion_funnel = _conversion_funnel_window(
        store.id, since=today_since, until=today_until
    )
    conv_cumulative_today = _cumulative_conversion_num(store.id, until=today_until)
    conv_cumulative_yesterday = _cumulative_conversion_num(store.id, until=y_until)
    # Like orders_delta: growth of running overall conversion %, not today-vs-yesterday daily rate.
    conversion_delta = pct_delta(conv_cumulative_today, conv_cumulative_yesterday)

    return {
        "metrics": {
            "orders_count": orders_today,
            "orders_delta_pct": pct_delta(orders_total_today, orders_total_yesterday),
            "revenue": money_str(revenue_today),
            "revenue_delta_pct": pct_delta(revenue_total_today, revenue_total_yesterday),
            "customers_count": customers_today,
            "customers_delta_pct": pct_delta(
                customers_total_today, customers_total_yesterday
            ),
            "visitors_count": visitors_today,
            "visitors_delta_pct": pct_delta(visitors_today, visitors_yesterday),
        },
        "sales_chart": _sales_chart(
            store.id,
            since=since,
            until=until,
            first_day=first_day,
            days=days,
            reporting_tz=reporting_tz,
        ),
        "recent_orders": [serialize_order_list(o) for o in recent],
        "bot": {
            "is_running": bool(bot.is_running) if bot else False,
            "username": (bot.username or None) if bot else None,
        },
        "conversion_pct": today_conversion,
        "conversion_delta_pct": conversion_delta,
        "conversion_funnel": conversion_funnel,
        "conversion_clients_total": customers_total_today,
        "reporting_timezone": str(reporting_tz.key),
    }
