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
from .exceptions import ClientError
from .models import Category, Order, OrderItem, Product, Store, StoreBot, StoreCustomer
from .money import ZERO, MONEY_QUANT, money_str
from .notification_services import notify_new_customer, notify_new_order
from .orders_services import _next_order_number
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
        .select_related("category")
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
        .select_related("category")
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
        .select_related("category")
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
    display_name: str,
    phone: str,
    telegram_id: int | None,
    username: str = "",
) -> tuple[StoreCustomer, bool]:
    name = (display_name or "").strip()
    if not name:
        raise ClientError("VALIDATION_ERROR", "display_name is required", 422)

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
                display_name=name[:128],
                username=(username or "")[:64],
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

    fields: list[str] = []
    if customer.display_name != name[:128]:
        customer.display_name = name[:128]
        fields.append("display_name")
    if phone and customer.phone != phone[:16]:
        customer.phone = phone[:16]
        fields.append("phone")
    if telegram_id is not None and customer.telegram_id != telegram_id:
        customer.telegram_id = telegram_id
        fields.append("telegram_id")
    if username and customer.username != username[:64]:
        customer.username = username[:64]
        fields.append("username")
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
    return {
        "id": order.id,
        "number": order.number,
        "status": order.status,
        "currency": order.currency,
        "total": money_str(order.total),
        "created_at": iso_dt(order.created_at),
        "customer": {
            "display_name": order.customer.display_name,
            "phone": order.customer.phone or None,
            "telegram_id": order.customer.telegram_id,
        },
        "items": [
            {
                "product_id": item.product_id,
                "name": item.name,
                "quantity": item.quantity,
                "unit_price": money_str(item.unit_price),
                "line_total": money_str(item.line_total),
                "tone": item.tone or None,
            }
            for item in order.items.all()
        ],
    }


@transaction.atomic
def place_public_order(
    slug: str,
    *,
    customer: dict[str, Any],
    items: list[dict[str, Any]],
    telegram_init_data: str | None = None,
) -> dict[str, Any]:
    store = resolve_public_store(slug)
    phone = _normalize_public_phone(customer.get("phone"), required=True)
    display_name = customer.get("display_name") or ""

    body_tg_id = customer.get("telegram_id")
    telegram_id: int | None = None
    if body_tg_id is not None and body_tg_id != "":
        try:
            telegram_id = int(body_tg_id)
        except (TypeError, ValueError) as exc:
            raise ClientError("VALIDATION_ERROR", "Invalid telegram_id", 422) from exc

    username = ""
    tg_user = _soft_telegram_user(store, telegram_init_data)
    if tg_user is not None:
        try:
            telegram_id = int(tg_user["id"])
        except (TypeError, ValueError, KeyError):
            pass
        username = str(tg_user.get("username") or "")[:64]

    line_specs = _aggregate_order_items(items)
    product_ids = [row["product_id"] for row in line_specs]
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
        line_rows.append(
            {
                "product": product,
                "name": product.name,
                "quantity": qty,
                "unit_price": unit,
                "line_total": line_total,
                "tone": product.tone or "",
            }
        )

    store_customer, created = _upsert_store_customer(
        store,
        display_name=str(display_name),
        phone=phone,
        telegram_id=telegram_id,
        username=username,
    )

    order = Order.objects.create(
        store=store,
        customer=store_customer,
        number=_next_order_number(store.id),
        status=Order.Status.PROCESSING,
        currency=store.currency or "UZS",
        total=total,
    )
    OrderItem.objects.bulk_create(
        [
            OrderItem(
                order=order,
                product=row["product"],
                name=row["name"],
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


def _serialize_cover(_product: Product) -> dict[str, Any] | None:
    # StoreBox products have no media yet — null cover is valid for FE.
    return None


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
        .select_related("category")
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
                "category"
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
        Product.objects.filter(store_id=store.id, pk=variant_id).select_related("category").first()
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
        .select_related("category")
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
    lines = [
        {
            "product_id": item.product_id,
            "sku": "",
            "name": item.name,
            "quantity": item.quantity,
            "unit_price": money_str(item.unit_price),
            "line_total": money_str(item.line_total),
            "tone": item.tone or None,
            "snapshot": {
                "product_slug": str(item.product_id) if item.product_id else "",
                "options": {},
                "options_display": [],
                "cover": None,
            },
        }
        for item in items
    ]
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
            "display_name": order.customer.display_name,
            "phone": order.customer.phone or None,
            "telegram_id": order.customer.telegram_id,
        },
    }
    if detail:
        payload.update(
            {
                "subtotal": money_str(order.total),
                "shipping": "0",
                "shipping_address": {
                    "full_name": order.customer.display_name,
                    "phone": order.customer.phone or "",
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
        for p in Product.objects.filter(store_id=store.id, id__in=product_ids).order_by("id")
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
            "telegram_id": None,
        },
        items=order_items,
        telegram_init_data=telegram_init_data,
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
