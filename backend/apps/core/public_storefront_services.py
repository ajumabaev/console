"""Public storefront catalog and guest order APIs by store slug (no auth)."""

from __future__ import annotations

import json
import logging
import secrets
from decimal import Decimal
from typing import Any

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Prefetch, Q

from .crypto import decrypt_text
from .customer_telegram import (
    apply_customer_profile,
    compose_display_name,
    normalize_tg_username,
    split_display_name,
    sync_customer_from_telegram,
)
from .exceptions import ClientError
from .media_services import product_cover_url
from .models import (
    Category,
    CustomerActivity,
    Order,
    OrderItem,
    Product,
    Store,
    StoreBot,
    StoreCustomer,
    StorefrontPayment,
)
from .money import ZERO, MONEY_QUANT, money_str
from .notification_services import notify_new_customer, notify_new_order
from .orders_services import _record_status_event, record_customer_activity
from .public_refs import next_order_number, normalize_legacy_order_numbers
from .pagination import list_envelope, paginate_queryset
from .period import iso_dt, utc_now
from .phones import normalize_uz_phone
from .redis_client import get_redis
from .telegram_webapp_auth import parse_telegram_webapp_init_data

logger = logging.getLogger(__name__)

# Legacy list endpoints may still accept these statuses; market catalog uses sellable only.
PUBLIC_PRODUCT_STATUSES = (Product.Status.ACTIVE, Product.Status.OUT_OF_STOCK)
BUYER_ORDERS_CAP = 50
SEARCH_Q_MAX = 64
CART_COOKIE_PREFIX = "storebox_cart_"
CART_TTL_SEC = 7 * 24 * 60 * 60
CART_REDIS_PREFIX = "storebox:cart:v1"
CHECKOUT_IDEM_TTL_SEC = 24 * 60 * 60
ALLOWED_CATALOG_SORTS = frozenset({"newest", "price_asc", "price_desc", "recommended"})
DEFAULT_SITE_COPY: dict[str, str] = {
    "contact.email": "",
    "contact.phone": "",
    "contact.instagram": "",
    "contact.telegram": "",
}


def resolve_public_store(slug: str, *, allow_inactive: bool = False) -> Store:
    cleaned = (slug or "").strip().lower()
    if not cleaned:
        raise ClientError("STORE_NOT_FOUND", "Store not found", 404)

    store = Store.objects.filter(slug=cleaned).first()
    if store is None:
        raise ClientError("STORE_NOT_FOUND", "Store not found", 404)
    if not allow_inactive and store.status != Store.Status.ACTIVE:
        raise ClientError("STORE_UNAVAILABLE", "Store is unavailable", 403)
    return store


def _serialize_public_product(product: Product) -> dict[str, Any]:
    # Never expose raw stock counts on the public storefront.
    return {
        "id": product.id,
        "name": product.name,
        "sku": product.sku,
        "category_id": product.category_id,
        "category_name": (
            product.category.name if product.category_id and product.category else None
        ),
        "price": money_str(product.price),
        "in_stock": _product_is_sellable(product),
        "status": product.status,
        "tone": product.tone or None,
    }


def get_public_storefront(slug: str) -> dict[str, Any]:
    store = resolve_public_store(slug)

    categories = list(
        Category.objects.filter(store_id=store.id, is_active=True).order_by("sort_order", "name", "id")
    )
    products = list(_public_products_qs(store.id))

    return {
        "store": {
            "public_id": str(store.public_id),
            "slug": store.slug,
            "name": store.name,
            "description": store.description or "",
            "currency": store.currency,
            "status": store.status,
        },
        "categories": [
            {
                "id": cat.id,
                "name": cat.name,
                "slug": cat.slug,
                "sort_order": cat.sort_order,
            }
            for cat in categories
        ],
        "products": [_serialize_public_product(product) for product in products],
    }


def get_public_product(slug: str, product_id: int) -> dict[str, Any]:
    store = resolve_public_store(slug)
    product = _public_products_qs(store.id).filter(pk=product_id).first()
    if product is None:
        raise ClientError("PRODUCT_NOT_FOUND", "Product not found", 404)

    data = _serialize_public_product(product)
    data["currency"] = store.currency or "UZS"
    data["store"] = {
        "slug": store.slug,
        "name": store.name,
        "public_id": str(store.public_id),
    }
    return data


def list_public_products(
    slug: str,
    *,
    q: str | None = None,
    category_id: int | None = None,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    store = resolve_public_store(slug)
    qs = _public_products_qs(store.id)

    if category_id is not None:
        qs = qs.filter(category_id=category_id)

    term = (q or "").strip()
    if term:
        if len(term) > SEARCH_Q_MAX:
            term = term[:SEARCH_Q_MAX]
        qs = qs.filter(Q(name__icontains=term) | Q(sku__icontains=term))

    items_raw, total, page, page_size = paginate_queryset(qs, page=page, page_size=page_size)
    items = [_serialize_public_product(p) for p in items_raw]
    return list_envelope(items, total=total, page=page, page_size=page_size)


def _normalize_public_phone(phone: str | None, *, required: bool) -> str:
    raw = (phone or "").strip()
    if not raw:
        if required:
            raise ClientError("PHONE_REQUIRED", "Phone is required", 422)
        return ""
    try:
        return normalize_uz_phone(raw)
    except ClientError as exc:
        if exc.code == "INVALID_PHONE":
            raise ClientError("VALIDATION_ERROR", exc.detail, 422) from exc
        raise


def _soft_telegram_user(store: Store, init_data: str | None) -> dict[str, Any] | None:
    raw = (init_data or "").strip()
    if not raw:
        return None
    bot = StoreBot.objects.filter(store_id=store.id).only("token_encrypted").first()
    if bot is None or not bot.token_encrypted:
        return None
    token = decrypt_text(bot.token_encrypted)
    if not token:
        return None
    return parse_telegram_webapp_init_data(raw, token)


def _aggregate_order_items(items: list[dict[str, Any]]) -> list[dict[str, int]]:
    if not items:
        raise ClientError("VALIDATION_ERROR", "Order items are required", 422)

    merged: dict[int, int] = {}
    for row in items:
        try:
            product_id = int(row.get("product_id"))
        except (TypeError, ValueError) as exc:
            raise ClientError("VALIDATION_ERROR", "Invalid product_id", 422) from exc
        try:
            qty = int(row.get("quantity") or 0)
        except (TypeError, ValueError) as exc:
            raise ClientError("VALIDATION_ERROR", "Invalid quantity", 422) from exc
        if qty < 1:
            raise ClientError("VALIDATION_ERROR", "quantity must be >= 1", 422)
        merged[product_id] = merged.get(product_id, 0) + qty

    return [{"product_id": pid, "quantity": qty} for pid, qty in merged.items()]


def _upsert_store_customer(
    store: Store,
    *,
    first_name: str = "",
    last_name: str = "",
    display_name: str = "",
    phone: str,
    telegram_id: int | None,
    username: str = "",
) -> tuple[StoreCustomer, bool]:
    """Prefer Telegram identity so checkout orders always land on the Mini App customer."""
    fn = (first_name or "").strip()
    ln = (last_name or "").strip()
    if not fn:
        fn, ln = split_display_name(display_name)
    if not fn:
        raise ClientError("VALIDATION_ERROR", "first_name is required", 422)

    un = normalize_tg_username(username)
    composed = compose_display_name(fn, ln) or "Customer"
    phone_norm = (phone or "").strip()[:16]

    # Telegram first — phone-only rows must not steal Mini App orders.
    customer = None
    if telegram_id is not None:
        customer = (
            StoreCustomer.objects.select_for_update()
            .filter(store_id=store.id, telegram_id=telegram_id)
            .first()
        )

    phone_owner = None
    if phone_norm:
        phone_owner = (
            StoreCustomer.objects.select_for_update()
            .filter(store_id=store.id, phone=phone_norm)
            .first()
        )

    if customer is None and phone_owner is not None:
        # Reuse phone row only when it is not bound to a different Telegram account.
        if phone_owner.telegram_id is None or phone_owner.telegram_id == telegram_id:
            customer = phone_owner
            phone_owner = None

    if customer is None:
        try:
            customer = StoreCustomer.objects.create(
                store=store,
                first_name=fn[:128],
                last_name=ln[:128],
                display_name=composed[:128],
                username=un,
                phone=phone_norm,
                telegram_id=telegram_id,
            )
        except IntegrityError:
            # Concurrent create on unique (store, telegram_id) — re-fetch and update.
            if telegram_id is None:
                raise
            customer = (
                StoreCustomer.objects.select_for_update()
                .filter(store_id=store.id, telegram_id=telegram_id)
                .first()
            )
            if customer is None:
                raise
            created = False
        else:
            return customer, True
    else:
        created = False

    def _absorb_phone_orphan(orphan: StoreCustomer) -> None:
        """Move orphan guest orders onto the Telegram customer, then free the phone."""
        if orphan.id == customer.id or orphan.telegram_id is not None:
            return
        Order.objects.filter(store_id=store.id, customer_id=orphan.id).update(customer_id=customer.id)
        orphan.phone = ""
        orphan.save(update_fields=["phone"])

    # Free the phone on a guest/orphan row so the Telegram customer can claim it.
    if (
        phone_norm
        and phone_owner is not None
        and phone_owner.id != customer.id
        and phone_owner.telegram_id is None
    ):
        _absorb_phone_orphan(phone_owner)

    fields = apply_customer_profile(
        customer,
        first_name=fn,
        last_name=ln,
        username=un,
    )
    if phone_norm and customer.phone != phone_norm:
        # Don't overwrite if another Telegram-bound customer already owns this phone.
        conflict = (
            StoreCustomer.objects.filter(store_id=store.id, phone=phone_norm)
            .exclude(pk=customer.pk)
            .only("id", "telegram_id")
            .first()
        )
        if conflict is None or conflict.telegram_id is None:
            if conflict is not None:
                _absorb_phone_orphan(conflict)
            customer.phone = phone_norm
            fields.append("phone")
    if telegram_id is not None and customer.telegram_id != telegram_id:
        customer.telegram_id = telegram_id
        fields.append("telegram_id")
    if fields:
        customer.save(update_fields=fields)
    return customer, created


def _public_order_items_prefetch():
    return Prefetch("items", queryset=OrderItem.objects.order_by("id"))


def _public_orders_qs(store_id: int):
    return (
        Order.objects.filter(store_id=store_id)
        .select_related("customer", "store")
        .prefetch_related(_public_order_items_prefetch())
    )


def _market_customer_shipping_and_total(
    order: Order,
    *,
    items_subtotal: Decimal,
) -> tuple[Decimal, Decimal]:
    """
    Buyer-facing shipping + total for the market UI.
    Uses settled payment or store delivery settings — never admin `delivery_cost`.
    """
    from .store_delivery_services import store_shipping_amount

    method_key = (order.delivery_method or "").strip().lower()
    pickup = method_key in {"pickup", "self_pickup", "self-pickup"}

    payment = (
        order.storefront_payments.filter(status=StorefrontPayment.Status.SUCCEEDED)
        .order_by("-created_at")
        .values_list("amount", flat=True)
        .first()
    )
    if payment is not None:
        paid = (payment if isinstance(payment, Decimal) else Decimal(str(payment))).quantize(
            MONEY_QUANT
        )
        shipping = (paid - items_subtotal).quantize(MONEY_QUANT)
        if shipping < ZERO:
            shipping = ZERO
        return shipping, paid

    if pickup or method_key not in {"courier", "delivery", "standard"}:
        shipping = ZERO
    else:
        store = order.store if getattr(order, "store_id", None) else None
        shipping = store_shipping_amount(store) if store is not None else ZERO

    total = (items_subtotal + shipping).quantize(MONEY_QUANT)
    return shipping, total


def serialize_public_order_list(order: Order) -> dict[str, Any]:
    return {
        "id": order.id,
        "number": order.number,
        "status": order.status,
        "total": money_str(order.total),
        "currency": order.currency,
        "created_at": iso_dt(order.created_at),
        "products": [
            {"name": item.name, "qty": item.quantity, "tone": item.tone or None}
            for item in order.items.all()
        ],
    }


def serialize_public_order_detail(order: Order) -> dict[str, Any]:
    customer_name = (order.customer_display_name or order.customer.display_name or "").strip()
    customer_phone = (order.customer_phone or order.customer.phone or "").strip() or None
    return {
        "id": order.id,
        "number": order.number,
        "status": order.status,
        "currency": order.currency,
        "total": money_str(order.total),
        "created_at": iso_dt(order.created_at),
        "customer": {
            "display_name": customer_name,
            "phone": customer_phone,
            "telegram_id": order.customer.telegram_id,
        },
        "items": [
            {
                "product_id": item.product_id,
                "sku": (item.sku or "").strip() or None,
                "name": item.name,
                "image_url": (item.image_url or "").strip() or None,
                "quantity": item.quantity,
                "unit_price": money_str(item.unit_price),
                "line_total": money_str(item.line_total),
                "tone": item.tone or None,
            }
            for item in order.items.all()
        ],
    }


def _compose_delivery_address(shipping: dict[str, Any] | None) -> str:
    """Freeze checkout address on the order — never read live customer later."""
    from .delivery_address_snapshot import compose_delivery_address_line

    if not isinstance(shipping, dict):
        return ""
    method = str(
        shipping.get("method") or shipping.get("delivery_method") or shipping.get("type") or ""
    ).strip().lower()
    if method in {"courier", "delivery", "standard"}:
        return compose_delivery_address_line(shipping)
    parts = [
        str(
            shipping.get("line1")
            or shipping.get("branch_address")
            or shipping.get("address")
            or ""
        ).strip(),
        str(shipping.get("city") or "").strip(),
        str(shipping.get("district") or "").strip(),
        str(shipping.get("country") or "").strip(),
    ]
    return ", ".join(part for part in parts if part)[:512]


def _delivery_method_label(shipping: dict[str, Any] | None) -> str:
    if not isinstance(shipping, dict):
        return ""
    method = str(
        shipping.get("method")
        or shipping.get("delivery_method")
        or shipping.get("type")
        or ""
    ).strip()
    return method[:64]


@transaction.atomic
def place_public_order(
    slug: str,
    *,
    customer: dict[str, Any],
    items: list[dict[str, Any]],
    telegram_init_data: str | None = None,
    shipping: dict[str, Any] | None = None,
    payment_settled: bool = False,
) -> dict[str, Any]:
    if not payment_settled:
        raise ClientError(
            "PAYMENT_REQUIRED",
            "Order cannot be created without completed payment",
            422,
        )
    store = resolve_public_store(slug)
    from .store_customer_access import gate_public_store_customer

    gate_public_store_customer(slug, telegram_init_data, mode="mutate")
    phone = _normalize_public_phone(customer.get("phone"), required=True)
    display_name = customer.get("display_name") or ""
    ship = shipping if isinstance(shipping, dict) else {}
    checkout_recipient_name = (
        str(display_name).strip()
        or str(ship.get("full_name") or "").strip()
    )[:200]
    customer_email = str(
        customer.get("email") or ship.get("email") or ""
    ).strip()[:254]
    from .delivery_address_snapshot import delivery_address_meta_from_shipping

    delivery_address = _compose_delivery_address(ship)
    delivery_method = _delivery_method_label(ship)
    delivery_meta = delivery_address_meta_from_shipping(ship)

    body_tg_id = customer.get("telegram_id")
    telegram_id: int | None = None
    username = ""
    first_name = ""
    last_name = ""
    tg_user = _soft_telegram_user(store, telegram_init_data)
    if tg_user is not None:
        try:
            telegram_id = int(tg_user["id"])
        except (TypeError, ValueError, KeyError):
            pass
        # TG is authoritative for profile fields when present.
        first_name = str(tg_user.get("first_name") or "").strip()
        last_name = str(tg_user.get("last_name") or "").strip()
        username = normalize_tg_username(str(tg_user.get("username") or ""))
    elif body_tg_id is not None and body_tg_id != "":
        # Never trust client-supplied telegram_id without verified initData.
        raise ClientError(
            "TELEGRAM_REQUIRED",
            "Verified Telegram session required for telegram_id",
            401,
        )

    line_specs = _aggregate_order_items(items)
    product_ids = [row["product_id"] for row in line_specs]
    # No select_related: Postgres forbids FOR UPDATE on the nullable side of an outer join.
    products = {
        p.id: p
        for p in Product.objects.select_for_update()
        .filter(store_id=store.id, id__in=product_ids)
        .order_by("id")
    }

    total = ZERO
    line_rows: list[dict[str, Any]] = []
    for spec in line_specs:
        product = products.get(spec["product_id"])
        if product is None or product.status == Product.Status.ARCHIVED:
            raise ClientError("PRODUCT_NOT_FOUND", "Product not found", 404)
        if product.status != Product.Status.ACTIVE:
            raise ClientError("PRODUCT_UNAVAILABLE", "Product is unavailable", 422)
        qty = spec["quantity"]
        if product.stock < qty:
            raise ClientError("OUT_OF_STOCK", "Not enough stock", 422)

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

    store_customer, created = _upsert_store_customer(
        store,
        first_name=first_name,
        last_name=last_name,
        display_name=str(display_name),
        phone=phone,
        telegram_id=telegram_id,
        username=username,
    )

    from .store_delivery_services import store_shipping_amount

    method_key = str(
        ship.get("method") or ship.get("delivery_method") or ship.get("type") or ""
    ).strip().lower()
    if method_key in {"courier", "delivery", "standard"} and not delivery_address:
        raise ClientError("ADDRESS_REQUIRED", "Delivery address is required", 400)
    # Flat fee applies to courier; pickup / unknown stay free.
    delivery_cost = (
        store_shipping_amount(store)
        if method_key in {"courier", "delivery", "standard"}
        else ZERO
    )
    order_total = (total + delivery_cost).quantize(Decimal("0.01"))

    order = Order.objects.create(
        store=store,
        customer=store_customer,
        number=next_order_number(store),
        status=Order.Status.NEW,
        currency=store.currency or "UZS",
        total=order_total,
        customer_display_name=(
            checkout_recipient_name or (store_customer.display_name or "")
        )[:200],
        customer_username=(store_customer.username or "")[:64],
        customer_phone=(store_customer.phone or phone or "")[:32],
        customer_email=customer_email,
        delivery_method=delivery_method,
        delivery_address=delivery_address,
        delivery_address_meta=delivery_meta,
        delivery_cost=delivery_cost,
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

    for row in line_rows:
        product = row["product"]
        product.stock = product.stock - row["quantity"]
        update_fields = ["stock", "updated_at"]
        if product.stock == 0:
            product.status = Product.Status.OUT_OF_STOCK
            update_fields.append("status")
        product.save(update_fields=update_fields)

    now = utc_now()
    store_customer.last_order_at = now
    store_customer.save(update_fields=["last_order_at"])
    _record_status_event(order, Order.Status.NEW, at=now)
    record_customer_activity(
        store,
        store_customer,
        kind=CustomerActivity.Kind.ORDER_CREATED,
        detail=f"№{order.number}",
        at=now,
    )

    if created:
        notify_new_customer(store, store_customer)
    notify_new_order(store, order)

    order = _public_orders_qs(store.id).filter(pk=order.id).first()
    assert order is not None
    return serialize_public_order_detail(order)


def list_public_orders(slug: str, *, phone: str | None) -> dict[str, Any]:
    store = resolve_public_store(slug)
    normalize_legacy_order_numbers(store)
    phone_e164 = _normalize_public_phone(phone, required=True)
    customer_ids = list(
        StoreCustomer.objects.filter(store_id=store.id, phone=phone_e164).values_list("id", flat=True)
    )
    if not customer_ids:
        return {"items": [], "page": 1, "page_size": BUYER_ORDERS_CAP, "total": 0}

    orders = list(
        _public_orders_qs(store.id)
        .filter(customer_id__in=customer_ids)
        .order_by("-created_at", "-id")[:BUYER_ORDERS_CAP]
    )
    return {
        "items": [serialize_market_order(o, detail=False) for o in orders],
        "page": 1,
        "page_size": BUYER_ORDERS_CAP,
        "total": len(orders),
    }


def list_market_customer_orders(
    slug: str,
    *,
    telegram_init_data: str | None = None,
    phone: str | None = None,
    page: int = 1,
    page_size: int = 10,
    scope: str = "all",
) -> dict[str, Any]:
    """
    NikoVella-compatible buyer orders list.
    Prefer Telegram Mini App identity; fall back to phone lookup for guest tracking.
    """
    store = resolve_public_store(slug)
    from .store_customer_access import enforce_customer_access

    normalize_legacy_order_numbers(store)
    customer: StoreCustomer | None = None
    tg_user = _soft_telegram_user(store, telegram_init_data)
    if tg_user is not None:
        customer = sync_customer_from_telegram(store, tg_user)
        enforce_customer_access(customer, mode="read")
    elif phone:
        phone_e164 = _normalize_public_phone(phone, required=True)
        customer = StoreCustomer.objects.filter(store_id=store.id, phone=phone_e164).first()

    if customer is None:
        return {"items": [], "page": 1, "page_size": max(1, int(page_size or 10)), "total": 0}

    # Include orphan phone-only customers created before telegram-first upsert.
    customer_ids = {int(customer.id)}
    phone = (customer.phone or "").strip()
    if phone:
        for orphan_id in StoreCustomer.objects.filter(
            store_id=store.id,
            phone=phone,
            telegram_id__isnull=True,
        ).exclude(pk=customer.id).values_list("id", flat=True):
            customer_ids.add(int(orphan_id))

    qs = _public_orders_qs(store.id).filter(customer_id__in=customer_ids)
    if (scope or "").strip().lower() == "active":
        qs = qs.filter(
            status__in=(
                Order.Status.NEW,
                Order.Status.CONFIRMED,
                Order.Status.ASSEMBLING,
                Order.Status.DELIVERING,
            )
        )

    orders, total, page, page_size = paginate_queryset(
        qs.order_by("-created_at", "-id"),
        page=page,
        page_size=page_size,
    )
    return list_envelope(
        [serialize_market_order(o, detail=False) for o in orders],
        total=total,
        page=page,
        page_size=page_size,
    )


def get_public_order(
    slug: str,
    number: str,
    *,
    phone: str | None = None,
    telegram_init_data: str | None = None,
) -> dict[str, Any]:
    store = resolve_public_store(slug)
    cleaned_number = (number or "").strip()
    if not cleaned_number:
        raise ClientError("ORDER_NOT_FOUND", "Order not found", 404)

    qs = _public_orders_qs(store.id)
    tg_user = _soft_telegram_user(store, telegram_init_data)
    if tg_user is not None:
        from .store_customer_access import enforce_customer_access

        customer = sync_customer_from_telegram(store, tg_user)
        enforce_customer_access(customer, mode="read")
        order = qs.filter(customer_id=customer.id, number=cleaned_number).first()
        if order is None and cleaned_number.isdigit():
            order = qs.filter(customer_id=customer.id, pk=int(cleaned_number)).first()
        if order is None:
            raise ClientError("ORDER_NOT_FOUND", "Order not found", 404)
        return serialize_market_order(order, detail=True)

    # Guest lookup only when phone is explicitly provided (tracking links).
    # Missing identity must not become PHONE_REQUIRED for random /orders/{id} URLs.
    if not (phone or "").strip():
        raise ClientError("ORDER_NOT_FOUND", "Order not found", 404)

    phone_e164 = _normalize_public_phone(phone, required=True)
    order = (
        qs.filter(
            number=cleaned_number,
            customer__phone=phone_e164,
        )
        .first()
    )
    if order is None and cleaned_number.isdigit():
        order = qs.filter(pk=int(cleaned_number), customer__phone=phone_e164).first()
    if order is None:
        raise ClientError("ORDER_NOT_FOUND", "Order not found", 404)
    return serialize_market_order(order, detail=True)


# --- NikoVella-compatible market mirrors (store-scoped) -----------------


def cart_cookie_name(store_id: int) -> str:
    return f"{CART_COOKIE_PREFIX}{store_id}"


def _money_fixed(value: Decimal | int | str | None) -> str:
    if value is None:
        return "0.00"
    amount = value if isinstance(value, Decimal) else Decimal(str(value))
    return format(amount.quantize(MONEY_QUANT), "f")


def _product_key(product: Product) -> str:
    return str(product.id)


def _market_order_item_product_slug(item: OrderItem, store: Store | None) -> str:
    """PDP key only when catalog would return 200 — omit dead / inactive lines."""
    if store is None or not item.product_id:
        return ""
    key = str(item.product_id)
    try:
        _resolve_product_by_key(store, key)
    except ClientError:
        return ""
    return key


def _product_has_cover(product: Product | None) -> bool:
    if product is None:
        return False
    if getattr(product, "cover_id", None):
        return True
    return bool(product_cover_url(product))


def _product_is_sellable(product: Product | None) -> bool:
    return (
        product is not None
        and product.status == Product.Status.ACTIVE
        and product.stock > 0
        and _product_has_cover(product)
    )


def _serialize_cover(product: Product) -> dict[str, Any] | None:
    from .media_services import serialize_media_asset

    cover = getattr(product, "cover", None)
    if cover is None:
        url = product_cover_url(product, absolute=True)
        if not url:
            return None
        return {"url": url, "alt": product.name or ""}
    data = serialize_media_asset(cover, absolute=True)
    if not data.get("url"):
        return None
    data["alt"] = product.name or ""
    return data


def _serialize_market_product_card(product: Product, *, currency: str = "UZS") -> dict[str, Any]:
    sellable = _product_is_sellable(product)
    amount = _money_fixed(product.price)
    cur = (currency or "UZS").upper()
    return {
        "id": product.id,
        "slug": _product_key(product),
        "sku": product.sku,
        "name": product.name,
        "subtitle": (product.subtitle or "").strip(),
        "brand": None,
        "category": (
            {"slug": product.category.slug, "name": product.category.name}
            if product.category_id and product.category
            else None
        ),
        "cover": _serialize_cover(product),
        "price": amount,
        "currency": cur,
        # Legacy StarPay field names — values are store-native money (UZS), not USD.
        "price_from_usd": amount,
        # Boolean only — never leak raw stock counts to the market UI.
        "in_stock": sellable,
        "is_featured": bool(product.is_featured),
    }


def _serialize_market_product_detail(product: Product, store: Store) -> dict[str, Any]:
    currency = (store.currency or "UZS").upper()
    card = _serialize_market_product_card(product, currency=currency)
    amount = _money_fixed(product.price)
    # Cap used for cart stepper / add-to-cart; UI must not render this as "N left".
    available = int(product.stock or 0) if _product_is_sellable(product) else 0
    variant = {
        "id": product.id,
        "sku": product.sku,
        "options": {},
        "price": amount,
        "price_usd": amount,
        "compare_at_usd": None,
        "available": available,
        "is_active": _product_is_sellable(product),
    }
    card.update(
        {
            "description": (product.description or "").strip(),
            "care": "",
            "ingredients": "",
            "variants": [variant],
            "option_defs": [],
            "images": ([card["cover"]] if card.get("cover") else []),
            "collections": [],
            "currency": currency,
        }
    )
    return card


def _public_products_qs(store_id: int):
    """
    Single backend gate for every market product payload sent to the frontend:
    ACTIVE + stock ≥ 1 + cover photo. No client-side stock/photo filter.
    """
    return (
        Product.objects.filter(
            store_id=store_id,
            status=Product.Status.ACTIVE,
            stock__gte=1,
            cover_id__isnull=False,
        )
        .select_related("category", "cover")
        .order_by("-created_at", "id")
    )


def _resolve_product_by_key(store: Store, key: str) -> Product:
    cleaned = (key or "").strip()
    if not cleaned:
        raise ClientError("PRODUCT_NOT_FOUND", "Product not found", 404)

    qs = _public_products_qs(store.id)
    product: Product | None = None
    if cleaned.isdigit():
        product = qs.filter(pk=int(cleaned)).first()
    if product is None:
        product = qs.filter(sku=cleaned).first()
    if product is None:
        raise ClientError("PRODUCT_NOT_FOUND", "Product not found", 404)
    return product


def get_public_catalog_nav(slug: str) -> dict[str, Any]:
    store = resolve_public_store(slug)
    categories = list(
        Category.objects.filter(store_id=store.id, is_active=True).order_by("sort_order", "name", "id")
    )
    return {
        "categories": [
            {
                "slug": cat.slug,
                "kind": "",
                "name": cat.name,
                "image": None,
                "children": [],
            }
            for cat in categories
        ],
        "brands": [],
        "collections": [],
    }


def list_public_catalog_products(
    slug: str,
    *,
    q: str | None = None,
    category: str | None = None,
    category_id: int | None = None,
    sort: str | None = None,
    color: str | None = None,
    size: str | None = None,
    in_stock: bool = False,
    page: int = 1,
    page_size: int = 24,
) -> dict[str, Any]:
    store = resolve_public_store(slug)
    qs = _public_products_qs(store.id)

    if category_id is not None:
        qs = qs.filter(category_id=category_id)
    cat_slug = (category or "").strip()
    if cat_slug:
        qs = qs.filter(category__slug=cat_slug)

    term = (q or "").strip()
    if term:
        if len(term) > SEARCH_Q_MAX:
            term = term[:SEARCH_Q_MAX]
        qs = qs.filter(Q(name__icontains=term) | Q(sku__icontains=term))

    # Public catalog is already sellable-only; keep the flag for NikoVella search parity.
    _ = (color, size, in_stock)

    sort_key = (sort or "newest").strip().lower()
    if sort_key in {"recommendations"}:
        sort_key = "recommended"
    if sort_key not in ALLOWED_CATALOG_SORTS:
        sort_key = "newest"
    if sort_key == "price_asc":
        qs = qs.order_by("price", "id")
    elif sort_key == "price_desc":
        qs = qs.order_by("-price", "id")
    elif sort_key == "recommended":
        qs = qs.order_by("-is_featured", "-created_at", "-id")
    else:
        qs = qs.order_by("-created_at", "-id")

    items_raw, total, page, page_size = paginate_queryset(qs, page=page, page_size=page_size)
    currency = (store.currency or "UZS").upper()
    items = [_serialize_market_product_card(p, currency=currency) for p in items_raw]
    return list_envelope(items, total=total, page=page, page_size=page_size)


def get_public_catalog_product(slug: str, key: str) -> dict[str, Any]:
    store = resolve_public_store(slug)
    product = _resolve_product_by_key(store, key)
    return _serialize_market_product_detail(product, store)


def list_public_related_products(slug: str, key: str, *, limit: int = 4) -> dict[str, Any]:
    store = resolve_public_store(slug)
    source = _resolve_product_by_key(store, key)
    limit_n = max(1, min(int(limit or 4), 24))

    qs = _public_products_qs(store.id).exclude(pk=source.pk)
    picked: list[Product] = []
    seen: set[int] = set()

    if source.category_id:
        cat_qs = qs.filter(category_id=source.category_id)
        for product in cat_qs.filter(is_featured=True).order_by("-created_at", "-id")[: limit_n * 2]:
            if product.pk in seen:
                continue
            seen.add(product.pk)
            picked.append(product)
            if len(picked) >= limit_n:
                break
        if len(picked) < limit_n:
            for product in cat_qs.filter(is_featured=False).order_by("-created_at", "-id")[: limit_n * 2]:
                if product.pk in seen:
                    continue
                seen.add(product.pk)
                picked.append(product)
                if len(picked) >= limit_n:
                    break

    if len(picked) < limit_n:
        for product in qs.order_by("-created_at", "-id")[: limit_n * 2]:
            if product.pk in seen:
                continue
            seen.add(product.pk)
            picked.append(product)
            if len(picked) >= limit_n:
                break

    currency = (store.currency or "UZS").upper()
    return {"items": [_serialize_market_product_card(p, currency=currency) for p in picked[:limit_n]]}


def list_public_products_by_slugs(
    slug: str,
    *,
    slugs: list[str],
    limit: int = 12,
) -> dict[str, Any]:
    """Card payloads for recently-viewed / batch lookups (preserves request order)."""
    store = resolve_public_store(slug)
    limit_n = max(1, min(int(limit or 12), 24))
    clean: list[str] = []
    seen: set[str] = set()
    for raw in slugs:
        key = (raw or "").strip()[:120]
        if not key or key in seen:
            continue
        seen.add(key)
        clean.append(key)
        if len(clean) >= limit_n:
            break
    if not clean:
        return {"items": []}

    qs = _public_products_qs(store.id)
    by_id: dict[str, Product] = {}
    by_sku: dict[str, Product] = {}
    id_keys = [key for key in clean if key.isdigit()]
    if id_keys:
        for product in qs.filter(pk__in=[int(key) for key in id_keys]):
            by_id[str(product.id)] = product
    sku_keys = [key for key in clean if not key.isdigit()]
    if sku_keys:
        for product in qs.filter(sku__in=sku_keys):
            by_sku[product.sku] = product

    currency = (store.currency or "UZS").upper()
    items: list[dict[str, Any]] = []
    for key in clean:
        product = by_id.get(key) if key.isdigit() else by_sku.get(key)
        if product is None:
            continue
        items.append(_serialize_market_product_card(product, currency=currency))
    return {"items": items}


def get_public_search_meta(slug: str) -> dict[str, Any]:
    resolve_public_store(slug)
    return {
        "options": {},
        "colors": [],
        "color_labels": {},
        "sizes": [],
    }


def list_public_banners(slug: str, *, placement: str = "") -> list[dict[str, Any]]:
    resolve_public_store(slug)
    _ = placement
    return []


def _serialize_public_customer(customer: StoreCustomer, *, locale: str = "en") -> dict[str, Any]:
    """NikoVella-shaped AuthUser for market `/me` (store customer, not dashboard User)."""
    from .store_customer_access import customer_access_status
    display = (customer.display_name or "").strip()
    if not display:
        parts = [customer.first_name or "", customer.last_name or ""]
        display = " ".join(p for p in parts if p).strip() or (customer.username or "")
    lang = (locale or "en").strip().lower()
    if lang not in {"en", "ru", "uz"}:
        lang = "en"
    return {
        "id": customer.id,
        "email": "",
        "locale": lang,
        "timezone": "",
        "preferred_currency": "UZS",
        "display_name": display,
        "phone": customer.phone or "",
        "phone_verified": bool(customer.phone_verified),
        "has_password": False,
        "email_verified": False,
        "telegram_id": customer.telegram_id,
        "telegram_username": customer.username or "",
        "telegram_first_name": customer.first_name or "",
        "telegram_last_name": customer.last_name or "",
        "access_status": customer_access_status(customer),
        "is_frozen": bool(customer.is_frozen),
        "is_blocked": bool(customer.is_blocked),
    }


def get_public_store_me(
    slug: str,
    *,
    telegram_init_data: str | None = None,
    locale: str | None = None,
) -> dict[str, Any]:
    """Guest → `{user: null}`; Telegram Mini App → store customer profile."""
    store = resolve_public_store(slug)
    tg_user = _soft_telegram_user(store, telegram_init_data)
    if tg_user is None:
        return {"user": None}
    customer = sync_customer_from_telegram(store, tg_user)
    from .store_customer_access import enforce_customer_access

    enforce_customer_access(customer, mode="any")
    return {"user": _serialize_public_customer(customer, locale=locale or "en")}


def login_public_store_telegram(
    slug: str,
    *,
    telegram_init_data: str | None = None,
    locale: str | None = None,
    timezone_name: str | None = None,
) -> dict[str, Any]:
    """Upsert StoreCustomer from WebApp initData (no JWT — identity is Telegram header)."""
    _ = timezone_name
    store = resolve_public_store(slug)
    init = (telegram_init_data or "").strip()
    if not init:
        raise ClientError("TELEGRAM_REQUIRED", "Telegram init data required", 401)
    tg_user = _soft_telegram_user(store, init)
    if tg_user is None:
        raise ClientError("TELEGRAM_INVALID", "Invalid Telegram init data", 401)
    customer = sync_customer_from_telegram(store, tg_user)
    from .store_customer_access import enforce_customer_access

    enforce_customer_access(customer, mode="any")
    return {"user": _serialize_public_customer(customer, locale=locale or "en")}


def get_public_channel_subscription(slug: str) -> dict[str, Any]:
    store = resolve_public_store(slug)
    # Channel gate not configured per-store yet — treat as subscribed so UI stays quiet.
    _ = store
    return {
        "subscribed": True,
        "checkable": False,
        "channel_url": "",
        "channel_title": "",
        "channel_photo_url": "",
    }


def _yandex_places_configured() -> bool:
    from .yandex_places import places_configured

    return places_configured()


def _storefront_payment_methods(store: Store) -> list[dict[str, Any]]:
    from .storefront_payment_services import storefront_payment_methods_config

    return storefront_payment_methods_config(store)


def get_public_store_config(slug: str, *, locale: str | None = None) -> dict[str, Any]:
    # Config must load for frozen/maintenance so market StatusPage can render (not platform 500).
    store = resolve_public_store(slug, allow_inactive=True)
    from .services import get_or_create_app_config

    cfg = get_or_create_app_config()
    bot = StoreBot.objects.filter(store_id=store.id).only("username").first()
    bot_username = ((bot.username if bot else "") or "").strip().lstrip("@")
    lang = (locale or "en").strip().lower()
    if lang not in {"en", "ru", "uz"}:
        lang = "en"

    copy = dict(DEFAULT_SITE_COPY)
    if bot_username:
        copy["contact.telegram"] = f"https://t.me/{bot_username}"

    store_status = (store.status or Store.Status.ACTIVE).strip().lower()
    maintenance = bool(cfg.maintenance_mode) or store_status == Store.Status.MAINTENANCE
    currency = (store.currency or "UZS").upper()
    return {
        "store_name": store.name,
        "store_slug": store.slug,
        "locale": lang,
        "locales": ["en", "ru", "uz"],
        "default_currency": currency,
        "currencies": [currency],
        "usd_uzs_rate": "12500",
        "usd_eur_rate": "0.92",
        "maintenance": maintenance,
        "store_status": store_status,
        "telegram_bot_username": bot_username,
        "community_url": None,
        "copy": copy,
        "google_login": False,
        "apple_login": False,
        "email_login": False,
        "phone_login": False,
        "google_client_id": "",
        "apple_client_id": "",
        "payment_methods": _storefront_payment_methods(store),
        "yandex_maps_api_key": (getattr(settings, "YANDEX_MAPS_API_KEY", "") or "").strip(),
        "yandex_places_configured": _yandex_places_configured(),
    }


def _cart_redis_key(
    store_id: int,
    *,
    session_key: str = "",
    customer_id: int | None = None,
) -> str:
    # Prefer account-bound carts (NikoVella-style) so reload keeps the bag.
    if customer_id:
        return f"{CART_REDIS_PREFIX}:{store_id}:u{int(customer_id)}"
    return f"{CART_REDIS_PREFIX}:{store_id}:{session_key}"


def _new_cart_session_key() -> str:
    return secrets.token_urlsafe(24)


def _empty_cart_state(*, currency: str) -> dict[str, Any]:
    return {"currency": currency, "items": [], "next_item_id": 1}


def _resolve_cart_customer(
    store: Store,
    *,
    telegram_init_data: str | None,
) -> StoreCustomer | None:
    tg_user = _soft_telegram_user(store, telegram_init_data)
    if tg_user is None:
        return None
    try:
        return sync_customer_from_telegram(store, tg_user)
    except Exception:
        logger.warning("cart_customer_sync_failed store_id=%s", store.id, exc_info=True)
        return None


def _merge_cart_states(target: dict[str, Any], guest: dict[str, Any]) -> dict[str, Any]:
    """Merge guest lines into the account cart (quantities add; ids stay on target)."""
    if not guest.get("items"):
        return target
    by_product = {int(row["product_id"]): row for row in target.get("items") or []}
    next_id = int(target.get("next_item_id") or 1)
    for row in guest.get("items") or []:
        try:
            product_id = int(row["product_id"])
            quantity = int(row["quantity"] or 0)
        except (TypeError, ValueError, KeyError):
            continue
        if product_id < 1 or quantity < 1:
            continue
        existing = by_product.get(product_id)
        if existing is not None:
            existing["quantity"] = int(existing["quantity"]) + quantity
            guest_snap = _parse_stored_cart_snapshot(row.get("snapshot"))
            if guest_snap is not None and not existing.get("snapshot"):
                existing["snapshot"] = guest_snap
            continue
        line: dict[str, Any] = {"id": next_id, "product_id": product_id, "quantity": quantity}
        guest_snap = _parse_stored_cart_snapshot(row.get("snapshot"))
        if guest_snap is not None:
            line["snapshot"] = guest_snap
        by_product[product_id] = line
        next_id += 1
    items = list(by_product.values())
    for row in items:
        next_id = max(next_id, int(row["id"]) + 1)
    currency = str(target.get("currency") or guest.get("currency") or "UZS").upper()
    return {"currency": currency, "items": items, "next_item_id": next_id}


def _load_cart_state(
    store_id: int,
    session_key: str = "",
    *,
    customer_id: int | None = None,
    currency: str = "UZS",
) -> dict[str, Any]:
    # session_key stays positional so older call sites (`store_id, key, currency=`) still work.
    key = _cart_redis_key(store_id, session_key=session_key, customer_id=customer_id)
    try:
        raw = get_redis().get(key)
    except Exception:
        logger.warning("cart_redis_get_failed store_id=%s", store_id, exc_info=True)
        raw = None
    if not raw:
        return _empty_cart_state(currency=currency)
    try:
        data = json.loads(raw)
    except (TypeError, ValueError, json.JSONDecodeError):
        return _empty_cart_state(currency=currency)
    if not isinstance(data, dict):
        return _empty_cart_state(currency=currency)
    items = data.get("items")
    if not isinstance(items, list):
        items = []
    cleaned_items: list[dict[str, Any]] = []
    for row in items:
        if not isinstance(row, dict):
            continue
        try:
            item_id = int(row.get("id"))
            product_id = int(row.get("product_id"))
            quantity = int(row.get("quantity") or 0)
        except (TypeError, ValueError):
            continue
        if item_id < 1 or product_id < 1 or quantity < 1:
            continue
        entry: dict[str, Any] = {"id": item_id, "product_id": product_id, "quantity": quantity}
        snap = _parse_stored_cart_snapshot(row.get("snapshot"))
        if snap is not None:
            entry["snapshot"] = snap
        cleaned_items.append(entry)
    next_id = data.get("next_item_id")
    try:
        next_item_id = max(int(next_id or 1), 1)
    except (TypeError, ValueError):
        next_item_id = 1
    for row in cleaned_items:
        next_item_id = max(next_item_id, int(row["id"]) + 1)
    cur = str(data.get("currency") or currency or "UZS").upper()
    return {"currency": cur, "items": cleaned_items, "next_item_id": next_item_id}


def _save_cart_state(
    store_id: int,
    state: dict[str, Any],
    *,
    session_key: str = "",
    customer_id: int | None = None,
) -> None:
    key = _cart_redis_key(store_id, session_key=session_key, customer_id=customer_id)
    payload = json.dumps(state, separators=(",", ":"))
    try:
        get_redis().setex(key, CART_TTL_SEC, payload)
    except Exception:
        logger.warning("cart_redis_set_failed store_id=%s", store_id, exc_info=True)
        raise ClientError("CART_UNAVAILABLE", "Cart storage unavailable", 503)


def _delete_cart_state(
    store_id: int,
    *,
    session_key: str = "",
    customer_id: int | None = None,
) -> None:
    try:
        get_redis().delete(
            _cart_redis_key(store_id, session_key=session_key, customer_id=customer_id)
        )
    except Exception:
        logger.warning("cart_redis_delete_failed store_id=%s", store_id, exc_info=True)


def ensure_cart_session_key(raw: str | None) -> str:
    key = (raw or "").strip()
    if key and len(key) >= 8:
        return key[:128]
    return _new_cart_session_key()


def _open_cart_state(
    store: Store,
    *,
    session_key: str,
    telegram_init_data: str | None,
    currency: str | None = None,
) -> tuple[dict[str, Any], str, int | None]:
    """
    Load cart for guest cookie and/or Telegram customer (NikoVella-style account bag).
    Returns (state, cookie_session_key, customer_id|None).
    """
    cur = (currency or store.currency or "UZS").strip().upper() or (store.currency or "UZS")
    guest_key = ensure_cart_session_key(session_key)
    customer = _resolve_cart_customer(store, telegram_init_data=telegram_init_data)
    customer_id = int(customer.id) if customer is not None else None

    if customer_id is None:
        state = _load_cart_state(store.id, session_key=guest_key, currency=cur)
        state["currency"] = cur
        return state, guest_key, None

    user_state = _load_cart_state(store.id, customer_id=customer_id, currency=cur)
    guest_state = _load_cart_state(store.id, session_key=guest_key, currency=cur)
    if guest_state.get("items"):
        user_state = _merge_cart_states(user_state, guest_state)
        _save_cart_state(store.id, user_state, customer_id=customer_id)
        _delete_cart_state(store.id, session_key=guest_key)
    user_state["currency"] = cur
    return user_state, guest_key, customer_id


def _parse_stored_cart_snapshot(raw: Any) -> dict[str, Any] | None:
    if not isinstance(raw, dict):
        return None
    name = str(raw.get("name") or "").strip()
    if not name:
        return None
    unit_price = str(raw.get("unit_price") or "").strip() or "0.00"
    cover = raw.get("cover")
    cover_out: dict[str, str] | None = None
    if isinstance(cover, dict):
        url = str(cover.get("url") or "").strip()
        if url:
            cover_out = {"url": url[:512], "alt": str(cover.get("alt") or name)[:200]}
            raw_variants = cover.get("variants")
            if isinstance(raw_variants, dict) and raw_variants:
                cover_out["variants"] = {
                    str(k): str(v)[:512]
                    for k, v in raw_variants.items()
                    if v and str(k).isdigit()
                }
    captured_at = str(raw.get("captured_at") or "").strip()[:64] or None
    return {
        "name": name[:200],
        "sku": str(raw.get("sku") or "").strip()[:64],
        "product_slug": str(raw.get("product_slug") or "").strip()[:64],
        "unit_price": unit_price,
        "cover": cover_out,
        "category_name": str(raw.get("category_name") or "").strip()[:120],
        "tone": str(raw.get("tone") or "").strip()[:16],
        "captured_at": captured_at,
    }


def _build_cart_line_snapshot(product: Product) -> dict[str, Any]:
    category = product.category
    return {
        "name": (product.name or "")[:200],
        "sku": (product.sku or "")[:64],
        "product_slug": _product_key(product),
        "unit_price": _money_fixed(product.price),
        "cover": _serialize_cover(product),
        "category_name": ((category.name if category is not None else "") or "")[:120],
        "tone": (product.tone or "")[:16],
        "captured_at": iso_dt(utc_now()),
    }


_CART_SNAPSHOT_COMPARE_KEYS = (
    "name",
    "sku",
    "product_slug",
    "unit_price",
    "cover",
    "category_name",
    "tone",
)


def _snapshot_content_equal(a: dict[str, Any], b: dict[str, Any]) -> bool:
    for key in _CART_SNAPSHOT_COMPARE_KEYS:
        if a.get(key) != b.get(key):
            return False
    return True


def _public_cart_line_snapshot(stored: dict[str, Any]) -> dict[str, Any]:
    return {
        "product_slug": str(stored.get("product_slug") or ""),
        "sku": str(stored.get("sku") or ""),
        "name": str(stored.get("name") or ""),
        "category_name": str(stored.get("category_name") or ""),
        "options": {},
        "options_display": [],
        "cover": stored.get("cover"),
        "captured_at": stored.get("captured_at"),
    }


def _with_api_snapshot(item: dict[str, Any], stored: dict[str, Any] | None) -> dict[str, Any]:
    if stored is not None:
        item["snapshot"] = _public_cart_line_snapshot(stored)
    else:
        item["snapshot"] = None
    return item


def _touch_cart_row_snapshot(row: dict[str, Any], product: Product) -> bool:
    snap = _build_cart_line_snapshot(product)
    prev = row.get("snapshot")
    if isinstance(prev, dict) and _snapshot_content_equal(prev, snap):
        return False
    row["snapshot"] = snap
    return True


def _money_line_from_snapshot(snap: dict[str, Any], qty: int) -> tuple[str, str]:
    try:
        unit = Decimal(str(snap.get("unit_price") or "0"))
    except Exception:
        unit = ZERO
    line = (unit * qty).quantize(MONEY_QUANT)
    unit_s = _money_fixed(unit)
    return unit_s, _money_fixed(line)


def _cart_api_item_from_snapshot(
    row: dict[str, Any],
    snap: dict[str, Any],
    *,
    qty: int,
    unavailable: bool,
    available: int = 0,
    product_linkable: bool = False,
) -> dict[str, Any]:
    item_id = int(row["id"])
    product_id = int(row["product_id"])
    unit_s, line_s = _money_line_from_snapshot(snap, qty)
    return _with_api_snapshot(
        {
            "id": item_id,
            "quantity": qty,
            "sku": str(snap.get("sku") or ""),
            "variant_id": product_id,
            "options": {},
            "options_display": [],
            "available": available,
            "unavailable": unavailable,
            "product_linkable": product_linkable,
            "name": str(snap.get("name") or ""),
            "product_slug": str(snap.get("product_slug") or ""),
            "unit_price": unit_s,
            "line_total": line_s,
            "unit_price_usd": unit_s,
            "line_total_usd": line_s,
            "cover": snap.get("cover"),
            "material": "",
        },
        snap,
    )


def _persist_cart_if_snapshots_dirty(
    store_id: int,
    state: dict[str, Any],
    dirty: bool,
    *,
    session_key: str = "",
    customer_id: int | None = None,
) -> None:
    if not dirty:
        return
    _save_cart_state(store_id, state, session_key=session_key, customer_id=customer_id)


def _emit_public_cart(
    store: Store,
    state: dict[str, Any],
    session_key: str,
    customer_id: int | None,
) -> tuple[dict[str, Any], str]:
    payload, dirty = _serialize_cart_from_state(store, state)
    _persist_cart_if_snapshots_dirty(
        store.id,
        state,
        dirty,
        session_key=session_key,
        customer_id=customer_id,
    )
    return payload, session_key


def _serialize_cart_from_state(store: Store, state: dict[str, Any]) -> tuple[dict[str, Any], bool]:
    product_ids = [int(row["product_id"]) for row in state.get("items") or []]
    products: dict[int, Product] = {}
    if product_ids:
        products = {
            p.id: p
            for p in Product.objects.filter(store_id=store.id, id__in=product_ids).select_related(
                "category", "cover"
            )
        }

    items_out: list[dict[str, Any]] = []
    subtotal = ZERO
    snapshots_dirty = False
    for row in state.get("items") or []:
        product = products.get(int(row["product_id"]))
        qty = int(row["quantity"])
        item_id = int(row["id"])
        stored_snap = _parse_stored_cart_snapshot(row.get("snapshot"))

        if product is not None and _product_is_sellable(product):
            if _touch_cart_row_snapshot(row, product):
                snapshots_dirty = True
            available = int(product.stock or 0)
            unavailable = available < qty
            unit = product.price
            line = (unit * qty).quantize(MONEY_QUANT)
            if not unavailable:
                subtotal += line
            unit_s = _money_fixed(unit)
            line_s = _money_fixed(line)
            live_snap = _parse_stored_cart_snapshot(row.get("snapshot"))
            items_out.append(
                _with_api_snapshot(
                    {
                        "id": item_id,
                        "quantity": qty,
                        "sku": product.sku,
                        "variant_id": product.id,
                        "options": {},
                        "options_display": [],
                        "available": available,
                        "unavailable": unavailable,
                        "product_linkable": True,
                        "name": product.name,
                        "product_slug": _product_key(product),
                        "unit_price": unit_s,
                        "line_total": line_s,
                        "unit_price_usd": unit_s,
                        "line_total_usd": line_s,
                        "cover": _serialize_cover(product),
                        "material": "",
                    },
                    live_snap,
                )
            )
            continue

        snap = stored_snap
        if snap is None and product is not None:
            if _touch_cart_row_snapshot(row, product):
                snapshots_dirty = True
            snap = _parse_stored_cart_snapshot(row.get("snapshot")) or _build_cart_line_snapshot(
                product
            )

        available = 0
        if product is not None and product.status == Product.Status.ACTIVE:
            available = int(product.stock or 0)

        if snap is not None:
            items_out.append(
                _cart_api_item_from_snapshot(
                    row,
                    snap,
                    qty=qty,
                    unavailable=True,
                    available=available,
                    product_linkable=False,
                )
            )
            continue

        items_out.append(
            _with_api_snapshot(
                {
                    "id": item_id,
                    "quantity": qty,
                    "sku": "",
                    "variant_id": int(row["product_id"]),
                    "options": {},
                    "options_display": [],
                    "available": 0,
                    "unavailable": True,
                    "product_linkable": False,
                    "name": "",
                    "product_slug": "",
                    "unit_price": "0.00",
                    "line_total": "0.00",
                    "unit_price_usd": "0.00",
                    "line_total_usd": "0.00",
                    "cover": None,
                    "material": "",
                },
                None,
            )
        )

    currency = str(state.get("currency") or store.currency or "UZS").upper()
    from .store_delivery_services import store_shipping_amount

    shipping = store_shipping_amount(store) if items_out else ZERO
    total = subtotal + shipping
    subtotal_s = _money_fixed(subtotal)
    shipping_s = _money_fixed(shipping)
    total_s = _money_fixed(total)
    payload = {
        "currency": currency,
        "items": items_out,
        "subtotal": subtotal_s,
        "shipping": shipping_s,
        "total": total_s,
        "subtotal_usd": subtotal_s,
        "shipping_usd": shipping_s,
        "total_usd": total_s,
    }
    return payload, snapshots_dirty


def get_public_cart(
    slug: str,
    *,
    session_key: str,
    telegram_init_data: str | None = None,
) -> tuple[dict[str, Any], str]:
    from .store_customer_access import gate_public_store_customer

    gate_public_store_customer(slug, telegram_init_data, mode="read")
    store = resolve_public_store(slug)
    state, key, customer_id = _open_cart_state(
        store,
        session_key=session_key,
        telegram_init_data=telegram_init_data,
    )
    # Persist empty account cart so subsequent requests keep the same owner key.
    if customer_id is not None and not state.get("items"):
        _save_cart_state(store.id, state, customer_id=customer_id)
    return _emit_public_cart(store, state, key, customer_id)


def add_public_cart_item(
    slug: str,
    *,
    session_key: str,
    variant_id: int,
    quantity: int = 1,
    currency: str | None = None,
    telegram_init_data: str | None = None,
) -> tuple[dict[str, Any], str]:
    from .store_customer_access import gate_public_store_customer

    gate_public_store_customer(slug, telegram_init_data, mode="mutate")
    store = resolve_public_store(slug)
    if quantity < 1:
        raise ClientError("INVALID_QUANTITY", "Quantity must be at least 1", 400)
    state, key, customer_id = _open_cart_state(
        store,
        session_key=session_key,
        telegram_init_data=telegram_init_data,
        currency=currency,
    )

    product = (
        Product.objects.filter(store_id=store.id, pk=variant_id).select_related("category", "cover").first()
    )
    if not _product_is_sellable(product):
        raise ClientError("VARIANT_UNAVAILABLE", "This item is not available", 404)
    assert product is not None

    existing = next((row for row in state["items"] if int(row["product_id"]) == product.id), None)
    # Absolute upsert for the first create; increment only when the line already exists
    # (matches NikoVella). Frontend should POST once per new line.
    new_qty = quantity if existing is None else int(existing["quantity"]) + quantity
    if new_qty > int(product.stock):
        raise ClientError("OUT_OF_STOCK", "Not enough stock", 409)

    if existing is None:
        item_id = int(state["next_item_id"])
        state["next_item_id"] = item_id + 1
        state["items"].append(
            {
                "id": item_id,
                "product_id": product.id,
                "quantity": new_qty,
                "snapshot": _build_cart_line_snapshot(product),
            }
        )
    else:
        existing["quantity"] = new_qty
        _touch_cart_row_snapshot(existing, product)

    _save_cart_state(store.id, state, session_key=key, customer_id=customer_id)
    return _emit_public_cart(store, state, key, customer_id)


def set_public_cart_item_quantity(
    slug: str,
    *,
    session_key: str,
    item_id: int,
    quantity: int,
    telegram_init_data: str | None = None,
) -> tuple[dict[str, Any], str]:
    from .store_customer_access import gate_public_store_customer

    gate_public_store_customer(slug, telegram_init_data, mode="mutate")
    store = resolve_public_store(slug)
    state, key, customer_id = _open_cart_state(
        store,
        session_key=session_key,
        telegram_init_data=telegram_init_data,
    )
    item = next((row for row in state["items"] if int(row["id"]) == int(item_id)), None)
    if item is None:
        raise ClientError("CART_ITEM_NOT_FOUND", "Cart item not found", 404)

    if quantity < 1:
        state["items"] = [row for row in state["items"] if int(row["id"]) != int(item_id)]
        _save_cart_state(store.id, state, session_key=key, customer_id=customer_id)
        return _emit_public_cart(store, state, key, customer_id)

    product = (
        Product.objects.filter(store_id=store.id, pk=int(item["product_id"]))
        .select_related("category", "cover")
        .first()
    )
    if not _product_is_sellable(product):
        raise ClientError("VARIANT_UNAVAILABLE", "This item is not available", 409)
    assert product is not None
    if quantity > int(product.stock):
        raise ClientError("OUT_OF_STOCK", "Not enough stock", 409)

    item["quantity"] = quantity
    _touch_cart_row_snapshot(item, product)
    _save_cart_state(store.id, state, session_key=key, customer_id=customer_id)
    return _emit_public_cart(store, state, key, customer_id)


def clear_public_cart(
    slug: str,
    *,
    session_key: str,
    telegram_init_data: str | None = None,
) -> tuple[dict[str, Any], str]:
    from .store_customer_access import gate_public_store_customer

    gate_public_store_customer(slug, telegram_init_data, mode="mutate")
    store = resolve_public_store(slug)
    state, key, customer_id = _open_cart_state(
        store,
        session_key=session_key,
        telegram_init_data=telegram_init_data,
    )
    state = _empty_cart_state(currency=store.currency or "UZS")
    _save_cart_state(store.id, state, session_key=key, customer_id=customer_id)
    return _emit_public_cart(store, state, key, customer_id)


def _order_line_cover_variants(item: OrderItem, image_url: str) -> dict[str, str]:
    """Verified variants when the snapshot still points at the live cover, else derived keys."""
    from .media_derivatives import media_asset_variant_urls, variant_urls_for_stored_url

    product = getattr(item, "product", None)
    cover = getattr(product, "cover", None) if product is not None else None
    if cover is not None and cover.store_id == product.store_id and cover.file:
        key = (cover.file.name or "").strip().lstrip("/")
        if key and image_url.split("?", 1)[0].endswith(key):
            verified = media_asset_variant_urls(cover, absolute=True)
            if verified:
                return verified
    return variant_urls_for_stored_url(image_url)


def serialize_market_order(order: Order, *, detail: bool = True) -> dict[str, Any]:
    """NikoVella-compatible order payload (+ StoreBox extras for existing FE)."""
    store = order.store if getattr(order, "store_id", None) else None
    if store is None and getattr(order, "store_id", None):
        store = Store.objects.filter(pk=order.store_id).first()
    items = list(order.items.select_related("product", "product__cover").all())
    lines = []
    for item in items:
        image_url = (item.image_url or "").strip()
        cover = None
        if image_url:
            cover = {"url": image_url, "alt": item.name or ""}
            variants = _order_line_cover_variants(item, image_url)
            if variants:
                cover["variants"] = variants
        product_slug = _market_order_item_product_slug(item, store) if store else ""
        lines.append(
            {
                "product_id": item.product_id,
                "sku": (item.sku or "").strip(),
                "name": item.name,
                "quantity": item.quantity,
                "unit_price": money_str(item.unit_price),
                "line_total": money_str(item.line_total),
                "tone": item.tone or None,
                "snapshot": {
                    "product_slug": product_slug,
                    "sku": (item.sku or "").strip(),
                    "category_name": (item.category_name or "").strip(),
                    "options": {},
                    "options_display": [],
                    "cover": cover,
                },
            }
        )
    customer_name = (order.customer_display_name or order.customer.display_name or "").strip()
    customer_phone = (order.customer_phone or order.customer.phone or "").strip()
    delivery_method_key = (order.delivery_method or "").strip().lower()
    delivery_address = (order.delivery_address or "").strip()
    address_meta = (
        order.delivery_address_meta if isinstance(order.delivery_address_meta, dict) else {}
    )
    pickup_method = delivery_method_key in {"pickup", "self_pickup", "self-pickup"}
    items_subtotal = sum((item.line_total for item in items), ZERO).quantize(Decimal("0.01"))
    if items_subtotal < ZERO:
        items_subtotal = ZERO
    payload: dict[str, Any] = {
        "id": order.id,
        "number": order.number,
        "status": order.status,
        "currency": order.currency,
        "created_at": iso_dt(order.created_at),
        "items": lines,
        # Delivery assignment + courier cost are store-internal (dashboard / Telegram bot).
        "delivery": {
            "show": False,
            "show_eta": False,
            "eta_date": "",
            "hours_text": "",
            "rest_days": "",
            "branch_name": "",
            "landmark": "",
        },
        "pickup": {"ready": False, "barcode": "", "note": ""},
        "products": [
            {"name": item.name, "qty": item.quantity, "tone": item.tone or None} for item in items
        ],
        "customer": {
            "display_name": customer_name,
            "phone": customer_phone or None,
            "telegram_id": order.customer.telegram_id,
        },
    }
    shipping_address: dict[str, Any] = {
        "full_name": customer_name,
        "phone": customer_phone,
        "email": (order.customer_email or "").strip() or None,
        "line1": (address_meta.get("line1") or delivery_address or None) if address_meta else delivery_address or None,
    }
    if address_meta:
        for key, src in (
            ("city", "city"),
            ("apartment", "apartment"),
            ("entrance", "entrance"),
            ("floor", "floor"),
            ("intercom_code", "intercom_code"),
            ("courier_comment", "courier_comment"),
            ("lat", "lat"),
            ("lng", "lng"),
        ):
            val = address_meta.get(src)
            if val not in (None, ""):
                shipping_address[key] = val
    if pickup_method:
        shipping_address["branch_address"] = delivery_address or None
    customer_shipping, customer_total = _market_customer_shipping_and_total(
        order, items_subtotal=items_subtotal
    )
    payload["subtotal"] = money_str(items_subtotal)
    payload["shipping"] = money_str(customer_shipping)
    payload["total"] = money_str(customer_total)
    payload["shipping_address"] = shipping_address
    return payload


def _checkout_idem_key(store_id: int, idempotency_key: str) -> str:
    return f"storebox:checkout:idem:{store_id}:{idempotency_key}"


def checkout_public_cart(
    slug: str,
    *,
    session_key: str,
    shipping: dict[str, Any] | None,
    idempotency_key: str | None = None,
    telegram_init_data: str | None = None,
    currency: str | None = None,
) -> tuple[dict[str, Any], str]:
    """Deprecated — storefront orders are created only after payment settlement."""
    from .store_customer_access import gate_public_store_customer

    gate_public_store_customer(slug, telegram_init_data, mode="mutate")
    resolve_public_store(slug)
    raise ClientError(
        "PAYMENT_REQUIRED",
        "Complete payment via card transfer or Click/Payme before the order is created",
        422,
    )
