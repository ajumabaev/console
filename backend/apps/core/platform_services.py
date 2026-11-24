"""Platform admin: cross-tenant reads (no current_store required)."""

from __future__ import annotations

from decimal import Decimal
from typing import Any

from django.db.models import Prefetch, Q, Sum

from . import bot_services, catalog_services, orders_services
from .exceptions import ClientError
from .models import (
    Order,
    OrderItem,
    OrderStatusEvent,
    Product,
    Store,
    StoreBot,
)
from .orders_services import (
    _count_orders,
    _count_store_visitors,
    _sum_revenue,
    get_overview,
    normalize_legacy_order_numbers,
    serialize_order_list,
)
from .pagination import list_envelope, paginate_queryset
from zoneinfo import ZoneInfo

from .period import (
    analytics_period_bounds,
    pct_delta,
    period_filter_bounds,
    reporting_day_comparison_bounds,
)
from .services import list_stores_for_user


def _orders_platform_qs():
    return (
        Order.objects.select_related("customer", "store")
        .prefetch_related(
            Prefetch(
                "items",
                queryset=OrderItem.objects.order_by("id"),
            ),
            Prefetch(
                "status_events",
                queryset=OrderStatusEvent.objects.order_by("created_at", "id"),
            ),
        )
    )


def _serialize_order_platform(order: Order) -> dict[str, Any]:
    data = serialize_order_list(order)
    data["store_id"] = order.store_id
    data["store_name"] = (order.store.name if order.store else "") or ""
    return data


def _apply_order_list_filters(
    qs,
    *,
    q: str | None,
    status: str | None,
    period: str | None,
    customer_id: int | None,
    reporting_tz: ZoneInfo,
):
    from .models import Order as OrderModel

    _period_key, since, until = period_filter_bounds(
        period, tz=reporting_tz, allow_all=True, default="all"
    )
    if since is not None:
        qs = qs.filter(created_at__gte=since)
    if until is not None:
        qs = qs.filter(created_at__lt=until)

    status_key = (status or "all").strip().lower()
    allowed_status = {choice for choice, _label in OrderModel.Status.choices}
    if status_key in allowed_status:
        qs = qs.filter(status=status_key)
    elif status_key == "processing":
        qs = qs.filter(
            status__in=[
                OrderModel.Status.NEW,
                OrderModel.Status.CONFIRMED,
                OrderModel.Status.ASSEMBLING,
                OrderModel.Status.DELIVERING,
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
    return qs


def platform_stores(*, user) -> dict[str, Any]:
    return list_stores_for_user(user)


def platform_list_bots(
    *,
    store_id: int | None = None,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    qs = StoreBot.objects.select_related("store").order_by("store__name", "store_id")
    if store_id is not None:
        if not Store.objects.filter(pk=store_id).exists():
            raise ClientError("STORE_NOT_FOUND", "Store not found", 404)
        qs = qs.filter(store_id=store_id)
    items_raw, total, page, page_size = paginate_queryset(
        qs, page=page, page_size=page_size
    )
    items = []
    for bot in items_raw:
        store = bot.store
        has_token = bool(bot.token_encrypted)
        items.append(
            {
                "store_id": store.id,
                "store_name": store.name or "",
                "store_slug": store.slug,
                "display_name": bot.display_name or "",
                "username": bot.username or "",
                "has_token": has_token,
                "is_running": bot_services.is_bot_running_for_store(bot),
                "telegram": bot_services.serialize_telegram_health(bot),
            }
        )
    return list_envelope(items, total=total, page=page, page_size=page_size)


def platform_list_orders(
    *,
    store_id: int | None = None,
    q: str | None = None,
    status: str | None = None,
    period: str | None = None,
    customer_id: int | None = None,
    reporting_tz: ZoneInfo,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    if store_id is not None:
        store = Store.objects.filter(pk=store_id).first()
        if store is None:
            raise ClientError("STORE_NOT_FOUND", "Store not found", 404)
        normalize_legacy_order_numbers(store)
        data = orders_services.list_orders(
            store,
            q=q,
            status=status,
            period=period,
            customer_id=customer_id,
            reporting_tz=reporting_tz,
            page=page,
            page_size=page_size,
        )
        for item in data.get("items") or []:
            item["store_id"] = store.id
            item["store_name"] = store.name or ""
        return data

    qs = _orders_platform_qs()
    qs = _apply_order_list_filters(
        qs,
        q=q,
        status=status,
        period=period,
        customer_id=customer_id,
        reporting_tz=reporting_tz,
    )
    qs = qs.order_by("-created_at", "-id")
    items_raw, total, page, page_size = paginate_queryset(
        qs, page=page, page_size=page_size
    )
    items = [_serialize_order_platform(o) for o in items_raw]
    return list_envelope(items, total=total, page=page, page_size=page_size)


def platform_list_products(
    *,
    store_id: int | None = None,
    q: str | None = None,
    tab: str | None = None,
    category_id: int | None = None,
    sort: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    if store_id is not None:
        store = Store.objects.filter(pk=store_id).first()
        if store is None:
            raise ClientError("STORE_NOT_FOUND", "Store not found", 404)
        data = catalog_services.list_products(
            store,
            q=q,
            tab=tab,
            category_id=category_id,
            sort=sort,
            page=page,
            page_size=page_size,
        )
        for item in data.get("items") or []:
            item["store_id"] = store.id
            item["store_name"] = store.name or ""
        return data

    qs = Product.objects.select_related("category", "cover", "store")
    if q:
        term = q.strip()
        qs = qs.filter(
            Q(name__icontains=term)
            | Q(sku__icontains=term)
            | Q(category__name__icontains=term)
        )
    if category_id is not None:
        qs = qs.filter(category_id=category_id)

    tab_key = (tab or "all").strip().lower()
    if tab_key == "in_stock":
        qs = qs.filter(status=Product.Status.ACTIVE)
    elif tab_key == "out_of_stock":
        qs = qs.filter(status=Product.Status.OUT_OF_STOCK)
    elif tab_key == "archived":
        qs = qs.filter(status=Product.Status.ARCHIVED)
    elif tab_key not in {"", "all"}:
        raise ClientError("VALIDATION_ERROR", "Invalid tab", 422)

    sort_key = (sort or "newest").strip().lower()
    ordering = {
        "newest": ("-created_at", "-id"),
        "oldest": ("created_at", "id"),
        "price_asc": ("price", "id"),
        "price_desc": ("-price", "id"),
        "name": ("name", "id"),
    }.get(sort_key)
    if ordering is None:
        raise ClientError("VALIDATION_ERROR", "Invalid sort", 422)
    qs = qs.order_by(*ordering)

    items_raw, total, page, page_size = paginate_queryset(
        qs, page=page, page_size=page_size
    )
    items = []
    for product in items_raw:
        row = catalog_services.serialize_product_list(product)
        row["store_id"] = product.store_id
        row["store_name"] = (product.store.name if product.store else "") or ""
        items.append(row)
    return list_envelope(items, total=total, page=page, page_size=page_size, tabs=None)


def platform_list_customers(
    *,
    store_id: int | None = None,
    q: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    if store_id is not None:
        store = Store.objects.filter(pk=store_id).first()
        if store is None:
            raise ClientError("STORE_NOT_FOUND", "Store not found", 404)
        data = orders_services.list_customers(
            store, q=q, page=page, page_size=page_size
        )
        for item in data.get("items") or []:
            item["store_id"] = store.id
            item["store_name"] = store.name or ""
        return data

    from .models import StoreCustomer

    qs = StoreCustomer.objects.select_related("store").order_by("-created_at", "-id")
    if q:
        term = q.strip()
        qs = qs.filter(
            Q(display_name__icontains=term)
            | Q(username__icontains=term)
            | Q(phone__icontains=term)
        )
    items_raw, total, page, page_size = paginate_queryset(
        qs, page=page, page_size=page_size
    )
    from .orders_services import ZERO

    items = []
    by_store: dict[int, list[int]] = {}
    for row in items_raw:
        by_store.setdefault(row.store_id, []).append(row.id)
    aggs_by_store: dict[int, dict[int, dict]] = {}
    for sid, cids in by_store.items():
        aggs_by_store[sid] = orders_services._customer_aggregates(sid, cids)
    for row in items_raw:
        meta = aggs_by_store.get(row.store_id, {}).get(
            row.id, {"orders_count": 0, "total_spent": ZERO}
        )
        item = orders_services.serialize_customer_list(
            row,
            orders_count=meta["orders_count"],
            total_spent=meta["total_spent"],
        )
        item["store_id"] = row.store_id
        item["store_name"] = (row.store.name if row.store else "") or ""
        items.append(item)
    return list_envelope(items, total=total, page=page, page_size=page_size)


def platform_list_categories(
    *,
    store_id: int | None = None,
    q: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    if store_id is not None:
        store = Store.objects.filter(pk=store_id).first()
        if store is None:
            raise ClientError("STORE_NOT_FOUND", "Store not found", 404)
        data = catalog_services.list_categories(
            store, q=q, page=page, page_size=page_size
        )
        for item in data.get("items") or []:
            item["store_id"] = store.id
            item["store_name"] = store.name or ""
        return data

    from .models import Category

    qs = Category.objects.select_related("store").order_by("store__name", "name", "id")
    if q:
        term = q.strip()
        qs = qs.filter(Q(name__icontains=term))
    items_raw, total, page, page_size = paginate_queryset(
        qs, page=page, page_size=page_size
    )
    by_store: dict[int, list[int]] = {}
    for cat in items_raw:
        by_store.setdefault(cat.store_id, []).append(cat.id)
    counts_by_store: dict[int, dict[int, int]] = {}
    for sid, cids in by_store.items():
        counts_by_store[sid] = catalog_services._products_count_map(sid, cids)
    items = []
    for cat in items_raw:
        counts = counts_by_store.get(cat.store_id, {})
        row = catalog_services.serialize_category_list(
            cat, products_count=counts.get(cat.id, 0)
        )
        row["store_id"] = cat.store_id
        row["store_name"] = (cat.store.name if cat.store else "") or ""
        items.append(row)
    return list_envelope(items, total=total, page=page, page_size=page_size)


def platform_overview(
    *,
    store_id: int | None = None,
    period: str | None = None,
    reporting_tz: ZoneInfo,
) -> dict[str, Any]:
    if store_id is not None:
        store = Store.objects.filter(pk=store_id).first()
        if store is None:
            raise ClientError("STORE_NOT_FOUND", "Store not found", 404)
        return get_overview(store, period=period, reporting_tz=reporting_tz)

    period_key, since, until, _prev_since, _prev_until, days, first_day = analytics_period_bounds(
        period, tz=reporting_tz
    )

    store_ids = list(Store.objects.filter(status=Store.Status.ACTIVE).values_list("id", flat=True))
    if not store_ids:
        return {
            "metrics": {
                "orders_count": 0,
                "orders_delta_pct": "0",
                "revenue": "0",
                "revenue_delta_pct": "0",
                "customers_count": 0,
                "customers_delta_pct": "0",
                "visitors_count": 0,
                "visitors_delta_pct": "0%",
            },
            "sales_chart": {"labels": [], "values": []},
            "recent_orders": [],
            "bot": {"is_running": False, "username": None},
            "conversion_pct": "0",
            "conversion_delta_pct": "0%",
            "conversion_funnel": [
                {"key": "visitors", "count": 0, "percent": 0},
                {"key": "viewed", "count": 0, "percent": 0},
                {"key": "cart", "count": 0, "percent": 0},
                {"key": "ordered", "count": 0, "percent": 0},
                {"key": "completed", "count": 0, "percent": 0},
            ],
            "conversion_clients_total": 0,
            "reporting_timezone": str(reporting_tz.key),
        }

    from .money import money_str

    from .models import StoreCustomer

    today_since, today_until, y_since, y_until = reporting_day_comparison_bounds(
        reporting_tz
    )

    orders_today = sum(
        _count_orders(
            sid,
            since=today_since,
            until=today_until,
            status=Order.Status.COMPLETED,
        )
        for sid in store_ids
    )
    orders_total_today = sum(
        _count_orders(sid, until=today_until, status=Order.Status.COMPLETED)
        for sid in store_ids
    )
    orders_total_yesterday = sum(
        _count_orders(sid, until=y_until, status=Order.Status.COMPLETED)
        for sid in store_ids
    )

    revenue_today = sum(
        _sum_revenue(sid, since=today_since, until=today_until) for sid in store_ids
    )
    revenue_total_today = sum(_sum_revenue(sid, until=today_until) for sid in store_ids)
    revenue_total_yesterday = sum(_sum_revenue(sid, until=y_until) for sid in store_ids)

    customers_today = StoreCustomer.objects.filter(
        store_id__in=store_ids,
        created_at__gte=today_since,
        created_at__lt=today_until,
    ).count()
    customers_total_today = StoreCustomer.objects.filter(
        store_id__in=store_ids, created_at__lt=today_until
    ).count()
    customers_total_yesterday = StoreCustomer.objects.filter(
        store_id__in=store_ids, created_at__lt=y_until
    ).count()

    visitors_today = sum(
        _count_store_visitors(sid, since=today_since, until=today_until)
        for sid in store_ids
    )
    visitors_yesterday = sum(
        _count_store_visitors(sid, since=y_since, until=y_until) for sid in store_ids
    )

    recent_qs = _orders_platform_qs().filter(store_id__in=store_ids).order_by(
        "-created_at", "-id"
    )[:5]
    recent_orders = [_serialize_order_platform(o) for o in recent_qs]

    bots_running = StoreBot.objects.filter(store_id__in=store_ids, is_running=True).count()

    # Reuse chart window — merged revenue by day (simplified zeros for platform).
    from datetime import timedelta

    labels = [(first_day + timedelta(days=i)).isoformat() for i in range(days)]
    values = ["0" for _ in range(days)]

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
        "sales_chart": {"labels": labels, "values": values},
        "recent_orders": recent_orders,
        "bot": {
            "is_running": bots_running > 0,
            "username": None,
        },
        "conversion_pct": "0",
        "conversion_delta_pct": "0%",
        "conversion_funnel": [
            {"key": "visitors", "count": 0, "percent": 0},
            {"key": "viewed", "count": 0, "percent": 0},
            {"key": "cart", "count": 0, "percent": 0},
            {"key": "ordered", "count": 0, "percent": 0},
            {"key": "completed", "count": 0, "percent": 0},
        ],
        "conversion_clients_total": 0,
        "reporting_timezone": str(reporting_tz.key),
    }