"""Public storefront catalog and guest order APIs by store slug (no auth)."""

from __future__ import annotations

import json
import logging
import secrets
from decimal import Decimal
from typing import Any

from django.db import IntegrityError, transaction
from django.db.models import Prefetch, Q

from .crypto import decrypt_text
from .customer_telegram import (
    apply_customer_profile,
    compose_display_name,
    normalize_tg_username,
    split_display_name,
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
)
from .money import ZERO, MONEY_QUANT, money_str
from .notification_services import notify_new_customer, notify_new_order
from .orders_services import _next_order_number, _record_status_event, record_customer_activity
from .pagination import list_envelope, paginate_queryset
from .period import iso_dt, utc_now
from .phones import normalize_uz_phone
from .redis_client import get_redis
from .telegram_webapp_auth import parse_telegram_webapp_init_data

logger = logging.getLogger(__name__)

PUBLIC_PRODUCT_STATUSES = (Product.Status.ACTIVE, Product.Status.OUT_OF_STOCK)
BUYER_ORDERS_CAP = 50
SEARCH_Q_MAX = 64
CART_COOKIE_PREFIX = "storebox_cart_"
CART_TTL_SEC = 7 * 24 * 60 * 60
CART_REDIS_PREFIX = "storebox:cart:v1"
CHECKOUT_IDEM_TTL_SEC = 24 * 60 * 60
ALLOWED_CATALOG_SORTS = frozenset({"recommended", "newest", "price_asc", "price_desc"})
DEFAULT_SITE_COPY: dict[str, str] = {
    "contact.email": "",
    "contact.phone": "",
    "contact.instagram": "",
    "contact.telegram": "",
}


def resolve_public_store(slug: str) -> Store:
    cleaned = (slug or "").strip().lower()
    if not cleaned:
        raise ClientError("STORE_NOT_FOUND", "Store not found", 404)

    store = Store.objects.filter(slug=cleaned).first()
    if store is None:
        raise ClientError("STORE_NOT_FOUND", "Store not found", 404)
    if store.status != Store.Status.ACTIVE:
        raise ClientError("STORE_UNAVAILABLE", "Store is unavailable", 403)
    return store


def _serialize_public_product(product: Product) -> dict[str, Any]:
    return {
        "id": product.id,
        "name": product.name,
        "sku": product.sku,
        "category_id": product.category_id,
        "category_name": (
            product.category.name if product.category_id and product.category else None
        ),
        "price": money_str(product.price),
        "stock": product.stock,
        "status": product.status,
        "tone": product.tone or None,
    }


def get_public_storefront(slug: str) -> dict[str, Any]:
    store = resolve_public_store(slug)

    categories = list(
        Category.objects.filter(store_id=store.id, is_active=True).order_by("sort_order", "name", "id")
    )
    products = list(
        Product.objects.filter(store_id=store.id, status__in=PUBLIC_PRODUCT_STATUSES)
        .select_related("category", "cover")
        .order_by("-created_at", "id")
    )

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
    product = (
        Product.objects.filter(
            store_id=store.id,
            pk=product_id,
            status__in=PUBLIC_PRODUCT_STATUSES,
        )
        .select_related("category", "cover")
        .first()
    )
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
    qs = (
        Product.objects.filter(store_id=store.id, status__in=PUBLIC_PRODUCT_STATUSES)
        .select_related("category", "cover")
        .order_by("-created_at", "id")
    )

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
    fn = (first_name or "").strip()
    ln = (last_name or "").strip()
    if not fn:
        fn, ln = split_display_name(display_name)
    if not fn:
        raise ClientError("VALIDATION_ERROR", "first_name is required", 422)

    un = normalize_tg_username(username)
    composed = compose_display_name(fn, ln) or "Customer"

    customer = (
        StoreCustomer.objects.select_for_update()
        .filter(store_id=store.id, phone=phone)
        .first()
    )
    if customer is None and telegram_id is not None:
        customer = (
            StoreCustomer.objects.select_for_update()
            .filter(store_id=store.id, telegram_id=telegram_id)
            .first()
        )

    if customer is None:
        try:
            customer = StoreCustomer.objects.create(
                store=store,
                first_name=fn[:128],
                last_name=ln[:128],
                display_name=composed[:128],
                username=un,
                phone=phone[:16],
                telegram_id=telegram_id,
            )
        except IntegrityError:
            # Concurrent create on unique (store, telegram_id) — re-fetch and update.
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

    fields = apply_customer_profile(
        customer,
        first_name=fn,
        last_name=ln,
        username=un,
    )
    if phone and customer.phone != phone[:16]:
        customer.phone = phone[:16]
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
        .select_related("customer")
        .prefetch_related(_public_order_items_prefetch())
    )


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
    if not isinstance(shipping, dict):
        return ""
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
) -> dict[str, Any]:
    store = resolve_public_store(slug)
    phone = _normalize_public_phone(customer.get("phone"), required=True)
    display_name = customer.get("display_name") or ""
    ship = shipping if isinstance(shipping, dict) else {}
    customer_email = str(
        customer.get("email") or ship.get("email") or ""
    ).strip()[:254]
    delivery_address = _compose_delivery_address(ship)
    delivery_method = _delivery_method_label(ship)

    body_tg_id = customer.get("telegram_id")
    telegram_id: int | None = None
    if body_tg_id is not None and body_tg_id != "":
        try:
            telegram_id = int(body_tg_id)
        except (TypeError, ValueError) as exc:
            raise ClientError("VALIDATION_ERROR", "Invalid telegram_id", 422) from exc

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

    line_specs = _aggregate_order_items(items)
    product_ids = [row["product_id"] for row in line_specs]
    products = {
        p.id: p
        for p in Product.objects.select_for_update()
        .select_related("category", "cover")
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

    order = Order.objects.create(
        store=store,
        customer=store_customer,
        number=_next_order_number(store.id),
        status=Order.Status.NEW,
        currency=store.currency or "UZS",
        total=total,
        customer_display_name=(store_customer.display_name or "")[:200],
        customer_username=(store_customer.username or "")[:64],
        customer_phone=(store_customer.phone or phone or "")[:32],
        customer_email=customer_email,
        delivery_method=delivery_method,
        delivery_address=delivery_address,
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


def get_public_order(slug: str, number: str, *, phone: str | None) -> dict[str, Any]:
    store = resolve_public_store(slug)
    phone_e164 = _normalize_public_phone(phone, required=True)
    cleaned_number = (number or "").strip()
    if not cleaned_number:
        raise ClientError("ORDER_NOT_FOUND", "Order not found", 404)

    order = (
        _public_orders_qs(store.id)
        .filter(
            number=cleaned_number,
            customer__phone=phone_e164,
        )
        .first()
    )
    if order is None and cleaned_number.isdigit():
        order = (
            _public_orders_qs(store.id)
            .filter(pk=int(cleaned_number), customer__phone=phone_e164)
            .first()
        )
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


def _product_is_sellable(product: Product | None) -> bool:
    return product is not None and product.status == Product.Status.ACTIVE and product.stock > 0


def _serialize_cover(product: Product) -> dict[str, Any] | None:
    url = product_cover_url(product)
    if not url:
        return None
    return {"url": url, "alt": product.name or ""}


def _serialize_market_product_card(product: Product) -> dict[str, Any]:
    return {
        "id": product.id,
        "slug": _product_key(product),
        "sku": product.sku,
        "name": product.name,
        "subtitle": "",
        "brand": None,
        "category": (
            {"slug": product.category.slug, "name": product.category.name}
            if product.category_id and product.category
            else None
        ),
        "cover": _serialize_cover(product),
        "price_from_usd": _money_fixed(product.price),
        "in_stock": product.status == Product.Status.ACTIVE and product.stock > 0,
        "is_featured": False,
    }


def _serialize_market_product_detail(product: Product, store: Store) -> dict[str, Any]:
    card = _serialize_market_product_card(product)
    available = int(product.stock or 0) if product.status == Product.Status.ACTIVE else 0
    variant = {
        "id": product.id,
        "sku": product.sku,
        "options": {},
        "price_usd": _money_fixed(product.price),
        "compare_at_usd": None,
        "available": available,
        "is_active": product.status == Product.Status.ACTIVE,
    }
    card.update(
        {
            "description": "",
            "care": "",
            "ingredients": "",
            "variants": [variant],
            "option_defs": [],
            "images": [],
            "collections": [],
            "currency": store.currency or "UZS",
        }
    )
    return card


def _public_products_qs(store_id: int):
    return (
        Product.objects.filter(store_id=store_id, status__in=PUBLIC_PRODUCT_STATUSES)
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

    sort_key = (sort or "recommended").strip().lower()
    if sort_key not in ALLOWED_CATALOG_SORTS:
        sort_key = "recommended"
    if sort_key == "newest":
        qs = qs.order_by("-created_at", "-id")
    elif sort_key == "price_asc":
        qs = qs.order_by("price", "id")
    elif sort_key == "price_desc":
        qs = qs.order_by("-price", "id")
    else:
        qs = qs.order_by("-created_at", "id")

    items_raw, total, page, page_size = paginate_queryset(qs, page=page, page_size=page_size)
    items = [_serialize_market_product_card(p) for p in items_raw]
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
        for product in qs.filter(category_id=source.category_id).order_by("-created_at", "-id")[
            : limit_n * 2
        ]:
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

    return {"items": [_serialize_market_product_card(p) for p in picked[:limit_n]]}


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


def get_public_store_config(slug: str, *, locale: str | None = None) -> dict[str, Any]:
    store = resolve_public_store(slug)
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

    maintenance = bool(cfg.maintenance_mode) or store.status == Store.Status.MAINTENANCE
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
        "telegram_bot_username": bot_username,
        "community_url": None,
        "copy": copy,
        "google_login": False,
        "apple_login": False,
        "email_login": False,
        "phone_login": False,
        "google_client_id": "",
        "apple_client_id": "",
        "payment_methods": [
            {"id": "click", "available": False},
            {"id": "payme", "available": False},
        ],
        "yandex_maps_api_key": "",
        "yandex_places_configured": False,
    }


def _cart_redis_key(store_id: int, session_key: str) -> str:
    return f"{CART_REDIS_PREFIX}:{store_id}:{session_key}"


def _new_cart_session_key() -> str:
    return secrets.token_urlsafe(24)


def _empty_cart_state(*, currency: str) -> dict[str, Any]:
    return {"currency": currency, "items": [], "next_item_id": 1}


def _load_cart_state(store_id: int, session_key: str, *, currency: str) -> dict[str, Any]:
    key = _cart_redis_key(store_id, session_key)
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
        cleaned_items.append({"id": item_id, "product_id": product_id, "quantity": quantity})
    next_id = data.get("next_item_id")
    try:
        next_item_id = max(int(next_id or 1), 1)
    except (TypeError, ValueError):
        next_item_id = 1
    for row in cleaned_items:
        next_item_id = max(next_item_id, int(row["id"]) + 1)
    cur = str(data.get("currency") or currency or "UZS").upper()
    return {"currency": cur, "items": cleaned_items, "next_item_id": next_item_id}


def _save_cart_state(store_id: int, session_key: str, state: dict[str, Any]) -> None:
    key = _cart_redis_key(store_id, session_key)
    payload = json.dumps(state, separators=(",", ":"))
    try:
        get_redis().setex(key, CART_TTL_SEC, payload)
    except Exception:
        logger.warning("cart_redis_set_failed store_id=%s", store_id, exc_info=True)
        raise ClientError("CART_UNAVAILABLE", "Cart storage unavailable", 503)


def _delete_cart_state(store_id: int, session_key: str) -> None:
    try:
        get_redis().delete(_cart_redis_key(store_id, session_key))
    except Exception:
        logger.warning("cart_redis_delete_failed store_id=%s", store_id, exc_info=True)


def ensure_cart_session_key(raw: str | None) -> str:
    key = (raw or "").strip()
    if key and len(key) >= 8:
        return key[:128]
    return _new_cart_session_key()


def _serialize_cart_from_state(store: Store, state: dict[str, Any]) -> dict[str, Any]:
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
    for row in state.get("items") or []:
        product = products.get(int(row["product_id"]))
        qty = int(row["quantity"])
        item_id = int(row["id"])
        if product is None:
            items_out.append(
                {
                    "id": item_id,
                    "quantity": qty,
                    "sku": "",
                    "variant_id": int(row["product_id"]),
                    "options": {},
                    "options_display": [],
                    "available": 0,
                    "unavailable": True,
                    "name": "Unavailable",
                    "product_slug": str(row["product_id"]),
                    "unit_price_usd": "0.00",
                    "line_total_usd": "0.00",
                    "cover": None,
                    "material": "",
                }
            )
            continue

        sellable = _product_is_sellable(product)
        available = int(product.stock or 0) if product.status == Product.Status.ACTIVE else 0
        unavailable = (not sellable) or available < qty or available <= 0
        unit = product.price
        line = (unit * qty).quantize(MONEY_QUANT)
        if not unavailable:
            subtotal += line
        items_out.append(
            {
                "id": item_id,
                "quantity": qty,
                "sku": product.sku,
                "variant_id": product.id,
                "options": {},
                "options_display": [],
                "available": available,
                "unavailable": unavailable,
                "name": product.name,
                "product_slug": _product_key(product),
                "unit_price_usd": _money_fixed(unit),
                "line_total_usd": _money_fixed(line),
                "cover": _serialize_cover(product),
                "material": "",
            }
        )

    currency = str(state.get("currency") or store.currency or "UZS").upper()
    shipping = ZERO
    total = subtotal + shipping
    return {
        "currency": currency,
        "items": items_out,
        "subtotal_usd": _money_fixed(subtotal),
        "shipping_usd": _money_fixed(shipping),
        "total_usd": _money_fixed(total),
    }


def get_public_cart(slug: str, *, session_key: str) -> tuple[dict[str, Any], str]:
    store = resolve_public_store(slug)
    key = ensure_cart_session_key(session_key)
    state = _load_cart_state(store.id, key, currency=store.currency or "UZS")
    return _serialize_cart_from_state(store, state), key


def add_public_cart_item(
    slug: str,
    *,
    session_key: str,
    variant_id: int,
    quantity: int = 1,
    currency: str | None = None,
) -> tuple[dict[str, Any], str]:
    store = resolve_public_store(slug)
    if quantity < 1:
        raise ClientError("INVALID_QUANTITY", "Quantity must be at least 1", 400)
    key = ensure_cart_session_key(session_key)
    cur = (currency or store.currency or "UZS").strip().upper() or (store.currency or "UZS")
    state = _load_cart_state(store.id, key, currency=cur)
    state["currency"] = cur

    product = (
        Product.objects.filter(store_id=store.id, pk=variant_id).select_related("category", "cover").first()
    )
    if not _product_is_sellable(product):
        raise ClientError("VARIANT_UNAVAILABLE", "This item is not available", 404)
    assert product is not None

    existing = next((row for row in state["items"] if int(row["product_id"]) == product.id), None)
    new_qty = quantity if existing is None else int(existing["quantity"]) + quantity
    if new_qty > int(product.stock):
        raise ClientError("OUT_OF_STOCK", "Not enough stock", 409)

    if existing is None:
        item_id = int(state["next_item_id"])
        state["next_item_id"] = item_id + 1
        state["items"].append({"id": item_id, "product_id": product.id, "quantity": new_qty})
    else:
        existing["quantity"] = new_qty

    _save_cart_state(store.id, key, state)
    return _serialize_cart_from_state(store, state), key


def set_public_cart_item_quantity(
    slug: str,
    *,
    session_key: str,
    item_id: int,
    quantity: int,
) -> tuple[dict[str, Any], str]:
    store = resolve_public_store(slug)
    key = ensure_cart_session_key(session_key)
    state = _load_cart_state(store.id, key, currency=store.currency or "UZS")
    item = next((row for row in state["items"] if int(row["id"]) == int(item_id)), None)
    if item is None:
        raise ClientError("CART_ITEM_NOT_FOUND", "Cart item not found", 404)

    if quantity < 1:
        state["items"] = [row for row in state["items"] if int(row["id"]) != int(item_id)]
        _save_cart_state(store.id, key, state)
        return _serialize_cart_from_state(store, state), key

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
    _save_cart_state(store.id, key, state)
    return _serialize_cart_from_state(store, state), key


def clear_public_cart(slug: str, *, session_key: str) -> tuple[dict[str, Any], str]:
    store = resolve_public_store(slug)
    key = ensure_cart_session_key(session_key)
    state = _empty_cart_state(currency=store.currency or "UZS")
    _save_cart_state(store.id, key, state)
    return _serialize_cart_from_state(store, state), key


def serialize_market_order(order: Order, *, detail: bool = True) -> dict[str, Any]:
    """NikoVella-compatible order payload (+ StoreBox extras for existing FE)."""
    items = list(order.items.all())
    lines = []
    for item in items:
        image_url = (item.image_url or "").strip()
        cover = {"url": image_url, "alt": item.name or ""} if image_url else None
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
                    "product_slug": str(item.product_id) if item.product_id else "",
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
    terminal = order.status in {Order.Status.COMPLETED, Order.Status.CANCELLED}
    payload: dict[str, Any] = {
        "id": order.id,
        "number": order.number,
        "status": order.status,
        "currency": order.currency,
        "total": money_str(order.total),
        "created_at": iso_dt(order.created_at),
        "items": lines,
        "delivery": {
            "show": not terminal,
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
    if detail:
        delivery_address = (order.delivery_address or "").strip()
        payload.update(
            {
                "subtotal": money_str(order.total),
                "shipping": money_str(order.delivery_cost),
                "shipping_address": {
                    "full_name": customer_name,
                    "phone": customer_phone,
                    "email": (order.customer_email or "").strip() or None,
                    "line1": delivery_address or None,
                },
            }
        )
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
    store = resolve_public_store(slug)
    key = ensure_cart_session_key(session_key)
    idem = (idempotency_key or "").strip()
    if idem and len(idem) >= 8:
        try:
            cached = get_redis().get(_checkout_idem_key(store.id, idem))
        except Exception:
            logger.warning("checkout_idem_get_failed store_id=%s", store.id, exc_info=True)
            cached = None
        if cached:
            order = _public_orders_qs(store.id).filter(pk=int(cached)).first()
            if order is not None:
                return serialize_market_order(order, detail=True), key

    ship = shipping if isinstance(shipping, dict) else {}
    display_name = str(ship.get("full_name") or "").strip()
    phone = str(ship.get("phone") or "").strip()
    if not display_name:
        raise ClientError("NAME_REQUIRED", "First name is required", 400)
    if not phone:
        raise ClientError("CONTACT_REQUIRED", "Phone is required", 400)

    cur = (currency or store.currency or "UZS").strip().upper()
    state = _load_cart_state(store.id, key, currency=cur)
    if not state["items"]:
        raise ClientError("CART_EMPTY", "Cart is empty", 400)

    product_ids = [int(row["product_id"]) for row in state["items"]]
    products = {
        p.id: p
        for p in Product.objects.filter(store_id=store.id, id__in=product_ids)
        .select_related("category", "cover")
        .order_by("id")
    }
    order_items: list[dict[str, Any]] = []
    for row in state["items"]:
        product = products.get(int(row["product_id"]))
        if not _product_is_sellable(product):
            continue
        assert product is not None
        qty = min(int(row["quantity"]), int(product.stock))
        if qty < 1:
            continue
        order_items.append({"product_id": product.id, "quantity": qty})

    if not order_items:
        raise ClientError("CART_EMPTY", "Cart has no available items", 400)

    order_payload = place_public_order(
        slug,
        customer={
            "display_name": display_name,
            "phone": phone,
            "email": str(ship.get("email") or "").strip(),
            "telegram_id": None,
        },
        items=order_items,
        telegram_init_data=telegram_init_data,
        shipping=ship,
    )
    order_id = int(order_payload["id"])
    order = _public_orders_qs(store.id).filter(pk=order_id).first()
    assert order is not None
    result = serialize_market_order(order, detail=True)

    clear_state = _empty_cart_state(currency=store.currency or "UZS")
    _save_cart_state(store.id, key, clear_state)

    if idem and len(idem) >= 8:
        try:
            get_redis().setex(_checkout_idem_key(store.id, idem), CHECKOUT_IDEM_TTL_SEC, str(order.id))
        except Exception:
            logger.warning("checkout_idem_set_failed store_id=%s", store.id, exc_info=True)

    return result, key
