"""Analytics aggregates from Order / OrderItem / Product / StoreCustomer."""

from __future__ import annotations

from datetime import date, timedelta
from decimal import Decimal
from typing import Any, Sequence

from django.db.models import Count, Max, Sum
from django.db.models.functions import Coalesce, TruncDate, TruncMonth, TruncWeek
from zoneinfo import ZoneInfo

from .exceptions import ClientError
from .media_services import product_cover_url, serialize_media_asset
from .models import Order, OrderItem, Product, Store, StoreCustomer
from .money import ZERO, money_str
from .orders_services import (
    _conversion_funnel_window,
    serialize_order_list,
    _orders_base_qs,
)
from .period import analytics_period_bounds, pct_delta, utc_now

# Match frontend `UNLIMITED_STOCK_THRESHOLD` — not «low stock».
_LOW_STOCK_MIN = 1
_LOW_STOCK_MAX = 5
_UNLIMITED_STOCK_THRESHOLD = 99_999


def _period_window(
    period: str | None,
    *,
    reporting_tz: ZoneInfo,
) -> tuple[str, Any, Any, Any, Any, int, date]:
    return analytics_period_bounds(period, tz=reporting_tz)


_NO_COVER: dict[str, Any] = {"cover_url": None, "cover_variants": None}


def _cover_fields(product: Product) -> dict[str, Any]:
    """`cover_url` + pre-sized `cover_variants` (dashboard thumbs never load the master)."""
    cover = getattr(product, "cover", None)
    if cover is not None and getattr(cover, "store_id", None) == product.store_id:
        media = serialize_media_asset(cover)
        url = (media.get("url") or "").strip()
        if url:
            return {"cover_url": url, "cover_variants": media.get("variants") or None}
    url = product_cover_url(product)
    return {"cover_url": url or None, "cover_variants": None}


def _cover_url_by_product_ids(product_ids: list[int]) -> dict[int, dict[str, Any]]:
    ids = [int(pk) for pk in product_ids if pk]
    if not ids:
        return {}
    return {
        p.id: _cover_fields(p)
        for p in Product.objects.filter(id__in=ids).select_related("cover")
    }


def _reporting_meta(reporting_tz: ZoneInfo) -> dict[str, str]:
    return {"reporting_timezone": str(reporting_tz.key)}


def _kpi(key: str, value: str, delta: str, *, amount: bool | None = None) -> dict[str, Any]:
    item: dict[str, Any] = {"key": key, "value": value, "delta": delta}
    if amount is not None:
        item["amount"] = amount
    return item


StoreScope = int | Sequence[int]


def _store_ids(scope: StoreScope) -> list[int]:
    if isinstance(scope, int):
        return [scope]
    return [int(x) for x in scope]


def _store_kw(scope: StoreScope, *, prefix: str = "") -> dict[str, Any]:
    ids = _store_ids(scope)
    if not ids:
        return {f"{prefix}store_id": -1}
    if len(ids) == 1:
        return {f"{prefix}store_id": ids[0]}
    return {f"{prefix}store_id__in": ids}


def _completed_qs(store_scope: StoreScope, *, since=None, until=None):
    qs = Order.objects.filter(**_store_kw(store_scope), status=Order.Status.COMPLETED)
    if since is not None:
        qs = qs.filter(created_at__gte=since)
    if until is not None:
        qs = qs.filter(created_at__lt=until)
    return qs


def _series_daily(
    store_scope: StoreScope,
    *,
    since,
    until,
    first_day: date,
    days: int,
    reporting_tz: ZoneInfo,
) -> tuple[list[str], list[str]]:
    rows = (
        _completed_qs(store_scope, since=since)
        .filter(created_at__lt=until)
        .annotate(day=TruncDate("created_at", tzinfo=reporting_tz))
        .values("day")
        .annotate(s=Coalesce(Sum("total"), Decimal("0")))
    )
    by_day: dict[date, Decimal] = {}
    for r in rows:
        bucket = r["day"]
        if hasattr(bucket, "date"):
            bucket = bucket.date()
        by_day[bucket] = r["s"] or ZERO
    labels: list[str] = []
    series: list[str] = []
    for i in range(days):
        day = first_day + timedelta(days=i)
        labels.append(day.isoformat())
        series.append(money_str(by_day.get(day, ZERO)))
    return labels, series


def analytics_overview(
    store: Store,
    *,
    period: str | None = None,
    reporting_tz: ZoneInfo,
) -> dict[str, Any]:
    from .public_refs import normalize_legacy_order_numbers

    normalize_legacy_order_numbers(store)
    period_key, since, until, prev_since, prev_until, days, first_day = _period_window(
        period, reporting_tz=reporting_tz
    )

    revenue = (
        _completed_qs(store.id, since=since, until=until).aggregate(s=Coalesce(Sum("total"), Decimal("0")))["s"]
        or ZERO
    )
    prev_revenue = (
        _completed_qs(store.id, since=prev_since, until=prev_until).aggregate(
            s=Coalesce(Sum("total"), Decimal("0"))
        )["s"]
        or ZERO
    )
    orders_n = Order.objects.filter(store_id=store.id, created_at__gte=since, created_at__lt=until).count()
    prev_orders = Order.objects.filter(
        store_id=store.id, created_at__gte=prev_since, created_at__lt=prev_until
    ).count()
    customers_n = StoreCustomer.objects.filter(
        store_id=store.id, created_at__gte=since, created_at__lt=until
    ).count()
    prev_customers = StoreCustomer.objects.filter(
        store_id=store.id, created_at__gte=prev_since, created_at__lt=prev_until
    ).count()
    aov = (revenue / Decimal(orders_n)) if orders_n else ZERO

    labels, series = _series_daily(
        store.id,
        since=since,
        until=until,
        first_day=first_day,
        days=days,
        reporting_tz=reporting_tz,
    )

    # Category share from snapshotted order-item category (not live Product).
    item_rows = (
        OrderItem.objects.filter(
            order__store_id=store.id,
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=since,
            order__created_at__lt=until,
        )
        .exclude(category_name="")
        .values("category_name")
        .annotate(qty=Coalesce(Sum("quantity"), 0))
        .order_by("-qty")
    )
    item_list = list(item_rows)[:6]
    total_qty = sum(int(r["qty"] or 0) for r in item_list)
    categories: list[dict[str, Any]] = []
    if total_qty > 0:
        categories = [
            {
                "label": r["category_name"] or "Other",
                "percent": round(100 * int(r["qty"] or 0) / total_qty),
            }
            for r in item_list
        ]

    top_rows = (
        OrderItem.objects.filter(
            order__store_id=store.id,
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=since,
            order__created_at__lt=until,
            product_id__isnull=False,
        )
        .values("product_id")
        .annotate(
            name=Max("name"),
            tone=Max("tone"),
            qty=Coalesce(Sum("quantity"), 0),
            revenue=Coalesce(Sum("line_total"), Decimal("0")),
        )
        .order_by("-revenue")[:5]
    )
    overview_cover_map = _cover_url_by_product_ids(
        [int(r["product_id"]) for r in top_rows if r.get("product_id")]
    )
    top_products = [
        {
            "id": int(r["product_id"]),
            "name": r["name"] or "—",
            "qty": int(r["qty"] or 0),
            "revenue": money_str(r["revenue"] or ZERO),
            "tone": r["tone"] or None,
            **overview_cover_map.get(int(r["product_id"]), _NO_COVER),
        }
        for r in top_rows
    ]

    # Repeat buyers: customers with >1 completed order in period / customers with >=1
    buyer_counts = (
        _completed_qs(store.id, since=since, until=until)
        .values("customer_id")
        .annotate(c=Count("id"))
    )
    buyers = list(buyer_counts)
    repeat_n = sum(1 for b in buyers if int(b["c"]) > 1)
    repeat_pct = "0%"
    if buyers:
        pct = (Decimal(repeat_n) / Decimal(len(buyers))) * Decimal("100")
        repeat_pct = f"{format(pct.quantize(Decimal('0.1')), 'f').rstrip('0').rstrip('.')}%"

    conversion, _conversion_num, _funnel = _conversion_funnel_window(
        store.id, since=since, until=until
    )

    growth = pct_delta(revenue, prev_revenue)

    return {
        "kpis": [
            _kpi("revenue", money_str(revenue), pct_delta(revenue, prev_revenue), amount=True),
            _kpi("orders", str(orders_n), pct_delta(orders_n, prev_orders)),
            _kpi("customers", str(customers_n), pct_delta(customers_n, prev_customers)),
            _kpi("aov", money_str(aov), "0%", amount=True),
        ],
        "dynamics": {
            "value": money_str(revenue),
            "delta": growth,
            "labels": labels,
            "series": series,
        },
        "growth_pct": growth,
        "repeat_pct": repeat_pct,
        "conversion_pct": conversion,
        "categories": categories,
        "top_products": top_products,
        **_reporting_meta(reporting_tz),
    }


def analytics_sales(
    store: Store,
    *,
    period: str | None = None,
    granularity: str | None = None,
    reporting_tz: ZoneInfo,
) -> dict[str, Any]:
    period_key, since, until, prev_since, prev_until, days, first_day = _period_window(
        period, reporting_tz=reporting_tz
    )
    gran = (granularity or "day").strip().lower()
    if gran not in {"day", "week", "month"}:
        raise ClientError("VALIDATION_ERROR", "Invalid granularity", 422)

    revenue = (
        _completed_qs(store.id, since=since, until=until).aggregate(s=Coalesce(Sum("total"), Decimal("0")))["s"]
        or ZERO
    )
    prev_revenue = (
        _completed_qs(store.id, since=prev_since, until=prev_until).aggregate(
            s=Coalesce(Sum("total"), Decimal("0"))
        )["s"]
        or ZERO
    )
    orders_n = Order.objects.filter(store_id=store.id, created_at__gte=since, created_at__lt=until).count()
    prev_orders = Order.objects.filter(
        store_id=store.id, created_at__gte=prev_since, created_at__lt=prev_until
    ).count()

    # Continuous buckets for the whole window (zeros included) — same fill as overview,
    # so day/week/month never collapse to a single sparse point.
    if gran == "day":
        labels, series = _series_daily(
            store.id,
            since=since,
            until=until,
            first_day=first_day,
            days=days,
            reporting_tz=reporting_tz,
        )
    else:
        trunc = TruncWeek if gran == "week" else TruncMonth
        rows = (
            _completed_qs(store.id, since=since, until=until)
            .annotate(bucket=trunc("created_at", tzinfo=reporting_tz))
            .values("bucket")
            .annotate(s=Coalesce(Sum("total"), Decimal("0")))
            .order_by("bucket")
        )
        by_bucket: dict[Any, Decimal] = {}
        for r in rows:
            bucket = r["bucket"]
            key = bucket.date() if hasattr(bucket, "date") else bucket
            by_bucket[key] = r["s"] or ZERO
        labels = []
        series = []
        cursor = first_day
        end = first_day + timedelta(days=days)
        while cursor < end:
            if gran == "week":
                # Align to Monday like TruncWeek (ISO).
                bucket_key = cursor - timedelta(days=cursor.weekday())
                step = 7
            else:
                bucket_key = cursor.replace(day=1)
                if cursor.month == 12:
                    step_date = cursor.replace(year=cursor.year + 1, month=1, day=1)
                else:
                    step_date = cursor.replace(month=cursor.month + 1, day=1)
                step = (step_date - cursor).days
            if not labels or labels[-1] != bucket_key.isoformat():
                labels.append(bucket_key.isoformat())
                series.append(money_str(by_bucket.get(bucket_key, ZERO)))
            cursor = cursor + timedelta(days=max(step, 1))
        if not labels:
            labels, series = _series_daily(
                store.id,
                since=since,
                until=until,
                first_day=first_day,
                days=min(days, 14),
                reporting_tz=reporting_tz,
            )

    status_rows = (
        Order.objects.filter(store_id=store.id, created_at__gte=since, created_at__lt=until)
        .values("status")
        .annotate(c=Count("id"))
    )
    by_status = {r["status"]: int(r["c"]) for r in status_rows}
    total_status = sum(by_status.values())
    denom = total_status or 1
    statuses = [
        {"key": key, "percent": round(100 * by_status.get(key, 0) / denom)}
        for key in (
            Order.Status.NEW,
            Order.Status.CONFIRMED,
            Order.Status.ASSEMBLING,
            Order.Status.DELIVERING,
            Order.Status.COMPLETED,
            Order.Status.CANCELLED,
        )
    ]
    if total_status == 0:
        statuses = []

    recent = list(_orders_base_qs(store.id).order_by("-created_at", "-id")[:8])

    return {
        "kpis": [
            _kpi("revenue", money_str(revenue), pct_delta(revenue, prev_revenue), amount=True),
            _kpi("orders", str(orders_n), pct_delta(orders_n, prev_orders)),
            _kpi(
                "completed",
                str(by_status.get(Order.Status.COMPLETED, 0)),
                "0%",
            ),
            _kpi(
                "cancelled",
                str(by_status.get(Order.Status.CANCELLED, 0)),
                "0%",
            ),
        ],
        "dynamics": {
            "value": money_str(revenue),
            "delta": pct_delta(revenue, prev_revenue),
            "labels": labels,
            "series": series,
        },
        "statuses": statuses,
        "statuses_total": total_status,
        "recent_orders": [serialize_order_list(o) for o in recent],
        **_reporting_meta(reporting_tz),
    }


def analytics_products(
    store: Store,
    *,
    period: str | None = None,
    table: str | None = None,
    reporting_tz: ZoneInfo,
) -> dict[str, Any]:
    _period_key, since, until, prev_since, prev_until, days, first_day = _period_window(
        period, reporting_tz=reporting_tz
    )
    table_key = (table or "profitable").strip().lower()
    if table_key not in {"profitable", "unpopular", "low_stock"}:
        raise ClientError("VALIDATION_ERROR", "Invalid table", 422)

    sold_n = (
        OrderItem.objects.filter(
            order__store_id=store.id,
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=since,
            order__created_at__lt=until,
        ).aggregate(q=Coalesce(Sum("quantity"), 0))["q"]
        or 0
    )
    prev_sold = (
        OrderItem.objects.filter(
            order__store_id=store.id,
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=prev_since,
            order__created_at__lt=prev_until,
        ).aggregate(q=Coalesce(Sum("quantity"), 0))["q"]
        or 0
    )
    revenue = (
        OrderItem.objects.filter(
            order__store_id=store.id,
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=since,
            order__created_at__lt=until,
        ).aggregate(s=Coalesce(Sum("line_total"), Decimal("0")))["s"]
        or ZERO
    )
    products_n = Product.objects.filter(store_id=store.id).exclude(status=Product.Status.ARCHIVED).count()
    low_stock_n = (
        Product.objects.filter(
            store_id=store.id,
            stock__gte=_LOW_STOCK_MIN,
            stock__lte=_LOW_STOCK_MAX,
        )
        .exclude(status=Product.Status.ARCHIVED)
        .count()
    )

    sold_rows = (
        OrderItem.objects.filter(
            order__store_id=store.id,
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=since,
            order__created_at__lt=until,
        )
        .annotate(day=TruncDate("order__created_at", tzinfo=reporting_tz))
        .values("day")
        .annotate(q=Coalesce(Sum("quantity"), 0))
    )
    sold_by_day: dict[date, int] = {}
    for r in sold_rows:
        bucket = r["day"]
        if hasattr(bucket, "date"):
            bucket = bucket.date()
        sold_by_day[bucket] = int(r["q"] or 0)
    dynamics_labels = [(first_day + timedelta(days=i)).isoformat() for i in range(days)]
    dynamics_series = [str(sold_by_day.get(first_day + timedelta(days=i), 0)) for i in range(days)]

    cat_rows = list(
        OrderItem.objects.filter(
            order__store_id=store.id,
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=since,
            order__created_at__lt=until,
        )
        .exclude(category_name="")
        .values("category_name")
        .annotate(qty=Coalesce(Sum("quantity"), 0))
        .order_by("-qty")
    )
    total_qty = sum(int(r["qty"] or 0) for r in cat_rows)
    tones = ["#3b82f6", "#22c55e", "#f59e0b", "#ef4444", "#0ea5e9", "#64748b"]
    categories: list[dict[str, Any]] = []
    if total_qty > 0:
        categories = [
            {
                "label": r["category_name"] or "Other",
                "percent": round(100 * int(r["qty"] or 0) / total_qty),
                "tone": tones[i % len(tones)],
            }
            for i, r in enumerate(cat_rows[:6])
        ]

    top_rows = (
        OrderItem.objects.filter(
            order__store_id=store.id,
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=since,
            order__created_at__lt=until,
            product_id__isnull=False,
        )
        .values("product_id")
        .annotate(
            name=Max("name"),
            tone=Max("tone"),
            sold=Coalesce(Sum("quantity"), 0),
        )
        .order_by("-sold")[:5]
    )
    top_cover_map = _cover_url_by_product_ids(
        [int(r["product_id"]) for r in top_rows if r.get("product_id")]
    )
    top = [
        {
            "id": int(r["product_id"]),
            "name": r["name"] or "—",
            "sold": int(r["sold"] or 0),
            "tone": r["tone"] or None,
            **top_cover_map.get(int(r["product_id"]), _NO_COVER),
        }
        for r in top_rows
    ]

    sold_by_product = {
        r["product_id"]: r
        for r in OrderItem.objects.filter(
            order__store_id=store.id,
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=since,
            order__created_at__lt=until,
            product_id__isnull=False,
        )
        .values("product_id")
        .annotate(sold=Coalesce(Sum("quantity"), 0), revenue=Coalesce(Sum("line_total"), Decimal("0")))
    }

    products = list(
        Product.objects.filter(store_id=store.id)
        .exclude(status=Product.Status.ARCHIVED)
        .select_related("cover")
        .order_by("name", "id")
    )

    table_rows: list[dict[str, Any]] = []
    if table_key == "low_stock":
        for p in sorted(products, key=lambda x: x.stock):
            if p.stock < _LOW_STOCK_MIN or p.stock > _LOW_STOCK_MAX:
                continue
            if p.stock >= _UNLIMITED_STOCK_THRESHOLD:
                continue
            meta = sold_by_product.get(p.id, {})
            table_rows.append(
                {
                    "id": p.id,
                    "name": p.name,
                    "sku": p.sku,
                    "sold": int(meta.get("sold") or 0),
                    "revenue": money_str(meta.get("revenue") or ZERO),
                    "stock": p.stock,
                    "tone": p.tone or None,
                    **_cover_fields(p),
                }
            )
            if len(table_rows) >= 20:
                break
    elif table_key == "unpopular":
        # Only products with sales in the period; lowest sold first.
        sold_products = [p for p in products if int(sold_by_product.get(p.id, {}).get("sold") or 0) > 0]
        ranked = sorted(
            sold_products,
            key=lambda p: (
                int(sold_by_product.get(p.id, {}).get("sold") or 0),
                Decimal(str(sold_by_product.get(p.id, {}).get("revenue") or 0)),
            ),
        )[:20]
        for p in ranked:
            meta = sold_by_product.get(p.id, {})
            table_rows.append(
                {
                    "id": p.id,
                    "name": p.name,
                    "sku": p.sku,
                    "sold": int(meta.get("sold") or 0),
                    "revenue": money_str(meta.get("revenue") or ZERO),
                    "stock": p.stock,
                    "tone": p.tone or None,
                    **_cover_fields(p),
                }
            )
    else:  # profitable
        # Only products with revenue in the period; highest revenue first.
        sold_products = [
            p
            for p in products
            if Decimal(str(sold_by_product.get(p.id, {}).get("revenue") or 0)) > 0
        ]
        ranked = sorted(
            sold_products,
            key=lambda p: Decimal(str(sold_by_product.get(p.id, {}).get("revenue") or 0)),
            reverse=True,
        )[:20]
        for p in ranked:
            meta = sold_by_product.get(p.id, {})
            table_rows.append(
                {
                    "id": p.id,
                    "name": p.name,
                    "sku": p.sku,
                    "sold": int(meta.get("sold") or 0),
                    "revenue": money_str(meta.get("revenue") or ZERO),
                    "stock": p.stock,
                    "tone": p.tone or None,
                    **_cover_fields(p),
                }
            )

    return {
        "kpis": [
            _kpi("sold", str(int(sold_n)), pct_delta(sold_n, prev_sold)),
            _kpi("revenue", money_str(revenue), "0%", amount=True),
            _kpi("products", str(products_n), "0%"),
            _kpi("low_stock", str(low_stock_n), "0%"),
        ],
        "dynamics": {
            "value": str(int(sold_n)),
            "delta": pct_delta(sold_n, prev_sold),
            "labels": dynamics_labels,
            "series": dynamics_series,
        },
        "categories": categories,
        "categories_total": int(sold_n),
        "top": top,
        "table_rows": table_rows,
        **_reporting_meta(reporting_tz),
    }


def analytics_customers(
    store: Store,
    *,
    period: str | None = None,
    series: str | None = None,
    reporting_tz: ZoneInfo,
) -> dict[str, Any]:
    period_key, since, until, prev_since, prev_until, days, first_day = _period_window(
        period, reporting_tz=reporting_tz
    )
    series_key = (series or "new").strip().lower()
    if series_key not in {"new", "total", "active"}:
        raise ClientError("VALIDATION_ERROR", "Invalid series", 422)

    new_n = StoreCustomer.objects.filter(
        store_id=store.id, created_at__gte=since, created_at__lt=until
    ).count()
    prev_new = StoreCustomer.objects.filter(
        store_id=store.id, created_at__gte=prev_since, created_at__lt=prev_until
    ).count()
    total_n = StoreCustomer.objects.filter(store_id=store.id).count()
    active_n = StoreCustomer.objects.filter(
        store_id=store.id, last_order_at__gte=utc_now() - timedelta(days=30)
    ).count()
    spent = (
        Order.objects.filter(
            store_id=store.id,
            status=Order.Status.COMPLETED,
            created_at__gte=since,
            created_at__lt=until,
        ).aggregate(s=Coalesce(Sum("total"), Decimal("0")))["s"]
        or ZERO
    )

    def _day_key(raw) -> date:
        if hasattr(raw, "date"):
            return raw.date()
        return raw

    if series_key == "new":
        rows = (
            StoreCustomer.objects.filter(
                store_id=store.id, created_at__gte=since, created_at__lt=until
            )
            .annotate(day=TruncDate("created_at", tzinfo=reporting_tz))
            .values("day")
            .annotate(c=Count("id"))
        )
        by_day = {_day_key(r["day"]): int(r["c"]) for r in rows}
        labels = [(first_day + timedelta(days=i)).isoformat() for i in range(days)]
        values = [by_day.get(first_day + timedelta(days=i), 0) for i in range(days)]
    elif series_key == "active":
        rows = (
            Order.objects.filter(store_id=store.id, created_at__gte=since, created_at__lt=until)
            .annotate(day=TruncDate("created_at", tzinfo=reporting_tz))
            .values("day")
            .annotate(c=Count("customer_id", distinct=True))
        )
        by_day = {_day_key(r["day"]): int(r["c"]) for r in rows}
        labels = [(first_day + timedelta(days=i)).isoformat() for i in range(days)]
        values = [by_day.get(first_day + timedelta(days=i), 0) for i in range(days)]
    else:
        # cumulative total snapshot per day approx = total before period + new up to day
        before = StoreCustomer.objects.filter(store_id=store.id, created_at__lt=since).count()
        rows = (
            StoreCustomer.objects.filter(
                store_id=store.id, created_at__gte=since, created_at__lt=until
            )
            .annotate(day=TruncDate("created_at", tzinfo=reporting_tz))
            .values("day")
            .annotate(c=Count("id"))
        )
        by_day = {_day_key(r["day"]): int(r["c"]) for r in rows}
        labels = []
        values = []
        running = before
        for i in range(days):
            day = first_day + timedelta(days=i)
            running += by_day.get(day, 0)
            labels.append(day.isoformat())
            values.append(running)

    blocked_n = StoreCustomer.objects.filter(store_id=store.id, is_blocked=True).count()
    frozen_n = StoreCustomer.objects.filter(
        store_id=store.id, is_frozen=True, is_blocked=False
    ).count()
    new_type_n = StoreCustomer.objects.filter(
        store_id=store.id,
        created_at__gte=since,
        created_at__lt=until,
        is_blocked=False,
        is_frozen=False,
    ).count()
    active_type_n = max(0, total_n - blocked_n - frozen_n - new_type_n)

    def _type_percent(count: int) -> int:
        if total_n <= 0:
            return 0
        return max(0, min(100, round(100 * count / total_n)))

    types: list[dict[str, Any]] = []
    if total_n > 0:
        types = [
            {"key": "new", "percent": _type_percent(new_type_n), "tone": "#3b82f6"},
            {
                "key": "active",
                "percent": _type_percent(active_type_n),
                "tone": "#22c55e",
            },
            {
                "key": "frozen",
                "percent": _type_percent(frozen_n),
                "tone": "#f59e0b",
            },
            {
                "key": "blocked",
                "percent": _type_percent(blocked_n),
                "tone": "#ef4444",
            },
        ]

    top_rows = (
        Order.objects.filter(
            store_id=store.id,
            status=Order.Status.COMPLETED,
            created_at__gte=since,
            created_at__lt=until,
            customer_id__isnull=False,
        )
        .values("customer_id", "customer__display_name")
        .annotate(
            orders=Count("id"),
            spent=Coalesce(Sum("total"), Decimal("0")),
        )
        .order_by("-spent")[:5]
    )
    tones = ["#3b82f6", "#22c55e", "#f59e0b", "#ef4444", "#0ea5e9"]
    top_customers: list[dict[str, Any]] = []
    for i, row in enumerate(top_rows):
        name = (row["customer__display_name"] or "").strip() or "—"
        parts = [p for p in name.split() if p]
        initials = "".join(p[0] for p in parts[:2]).upper() or name[:1].upper() or "?"
        orders_c = int(row["orders"] or 0)
        spent_v = row["spent"] or ZERO
        avg_v = (spent_v / Decimal(orders_c)) if orders_c else ZERO
        top_customers.append(
            {
                "id": int(row["customer_id"]),
                "name": name,
                "initials": initials,
                "tone": tones[i % len(tones)],
                "orders": orders_c,
                "spent": money_str(spent_v),
                "avg": money_str(avg_v),
            }
        )

    return {
        "kpis": [
            _kpi("new", str(new_n), pct_delta(new_n, prev_new)),
            _kpi("total", str(total_n), "0%"),
            _kpi("active", str(active_n), "0%"),
            _kpi("spent", money_str(spent), "0%", amount=True),
        ],
        "series": {"labels": labels, "values": values},
        "dynamics": {
            "value": str(new_n if series_key == "new" else active_n if series_key == "active" else total_n),
            "delta": pct_delta(new_n, prev_new) if series_key == "new" else "0%",
            "labels": labels,
            "series": [str(v) for v in values],
        },
        "types": types,
        "top_customers": top_customers,
        **_reporting_meta(reporting_tz),
    }


def _order_item_store_kw(scope: StoreScope) -> dict[str, Any]:
    return _store_kw(scope, prefix="order__")


def _empty_overview(reporting_tz: ZoneInfo) -> dict[str, Any]:
    return {
        "kpis": [],
        "dynamics": {"value": "0", "delta": "0", "labels": [], "series": []},
        "growth_pct": "0",
        "repeat_pct": "0",
        "conversion_pct": "0",
        "categories": [],
        "top_products": [],
        **_reporting_meta(reporting_tz),
    }


def analytics_overview_multi(
    store_ids: list[int],
    *,
    period: str | None = None,
    reporting_tz: ZoneInfo,
) -> dict[str, Any]:
    if not store_ids:
        return _empty_overview(reporting_tz)

    from .orders_services import _format_conversion_pct

    scope: StoreScope = store_ids
    period_key, since, until, prev_since, prev_until, days, first_day = _period_window(
        period, reporting_tz=reporting_tz
    )

    revenue = (
        _completed_qs(scope, since=since, until=until).aggregate(
            s=Coalesce(Sum("total"), Decimal("0"))
        )["s"]
        or ZERO
    )
    prev_revenue = (
        _completed_qs(scope, since=prev_since, until=prev_until).aggregate(
            s=Coalesce(Sum("total"), Decimal("0"))
        )["s"]
        or ZERO
    )
    orders_n = Order.objects.filter(
        **_store_kw(scope), created_at__gte=since, created_at__lt=until
    ).count()
    prev_orders = Order.objects.filter(
        **_store_kw(scope), created_at__gte=prev_since, created_at__lt=prev_until
    ).count()
    customers_n = StoreCustomer.objects.filter(
        **_store_kw(scope), created_at__gte=since, created_at__lt=until
    ).count()
    prev_customers = StoreCustomer.objects.filter(
        **_store_kw(scope), created_at__gte=prev_since, created_at__lt=prev_until
    ).count()
    aov = (revenue / Decimal(orders_n)) if orders_n else ZERO

    labels, series = _series_daily(
        scope,
        since=since,
        until=until,
        first_day=first_day,
        days=days,
        reporting_tz=reporting_tz,
    )

    item_rows = (
        OrderItem.objects.filter(
            **_order_item_store_kw(scope),
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=since,
            order__created_at__lt=until,
        )
        .exclude(category_name="")
        .values("category_name")
        .annotate(qty=Coalesce(Sum("quantity"), 0))
        .order_by("-qty")
    )
    item_list = list(item_rows)[:6]
    total_qty = sum(int(r["qty"] or 0) for r in item_list)
    categories: list[dict[str, Any]] = []
    if total_qty > 0:
        categories = [
            {
                "label": r["category_name"] or "Other",
                "percent": round(100 * int(r["qty"] or 0) / total_qty),
            }
            for r in item_list
        ]

    top_rows = (
        OrderItem.objects.filter(
            **_order_item_store_kw(scope),
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=since,
            order__created_at__lt=until,
            product_id__isnull=False,
        )
        .values("product_id")
        .annotate(
            name=Max("name"),
            tone=Max("tone"),
            qty=Coalesce(Sum("quantity"), 0),
            revenue=Coalesce(Sum("line_total"), Decimal("0")),
        )
        .order_by("-revenue")[:5]
    )
    overview_cover_map = _cover_url_by_product_ids(
        [int(r["product_id"]) for r in top_rows if r.get("product_id")]
    )
    top_products = [
        {
            "id": int(r["product_id"]),
            "name": r["name"] or "—",
            "qty": int(r["qty"] or 0),
            "revenue": money_str(r["revenue"] or ZERO),
            "tone": r["tone"] or None,
            **overview_cover_map.get(int(r["product_id"]), _NO_COVER),
        }
        for r in top_rows
    ]

    buyer_counts = (
        _completed_qs(scope, since=since, until=until)
        .values("store_id", "customer_id")
        .annotate(c=Count("id"))
    )
    buyers = list(buyer_counts)
    repeat_n = sum(1 for b in buyers if int(b["c"]) > 1)
    repeat_pct = "0%"
    if buyers:
        pct = (Decimal(repeat_n) / Decimal(len(buyers))) * Decimal("100")
        repeat_pct = f"{format(pct.quantize(Decimal('0.1')), 'f').rstrip('0').rstrip('.')}%"

    placed_n = Order.objects.filter(
        **_store_kw(scope), created_at__gte=since, created_at__lt=until
    ).count()
    completed_n = _completed_qs(scope, since=since, until=until).count()
    conversion, _conversion_num = _format_conversion_pct(completed_n, placed_n)

    growth = pct_delta(revenue, prev_revenue)

    return {
        "kpis": [
            _kpi("revenue", money_str(revenue), pct_delta(revenue, prev_revenue), amount=True),
            _kpi("orders", str(orders_n), pct_delta(orders_n, prev_orders)),
            _kpi("customers", str(customers_n), pct_delta(customers_n, prev_customers)),
            _kpi("aov", money_str(aov), "0%", amount=True),
        ],
        "dynamics": {
            "value": money_str(revenue),
            "delta": growth,
            "labels": labels,
            "series": series,
        },
        "growth_pct": growth,
        "repeat_pct": repeat_pct,
        "conversion_pct": conversion,
        "categories": categories,
        "top_products": top_products,
        **_reporting_meta(reporting_tz),
    }


def _serialize_recent_order_platform(order: Order) -> dict[str, Any]:
    data = serialize_order_list(order)
    data["store_id"] = order.store_id
    data["store_name"] = (order.store.name if getattr(order, "store", None) else "") or ""
    return data


def analytics_sales_multi(
    store_ids: list[int],
    *,
    period: str | None = None,
    granularity: str | None = None,
    reporting_tz: ZoneInfo,
) -> dict[str, Any]:
    if not store_ids:
        return {
            "kpis": [],
            "dynamics": {"value": "0", "delta": "0", "labels": [], "series": []},
            "statuses": [],
            "statuses_total": 0,
            "recent_orders": [],
            **_reporting_meta(reporting_tz),
        }

    scope: StoreScope = store_ids
    period_key, since, until, prev_since, prev_until, days, first_day = _period_window(
        period, reporting_tz=reporting_tz
    )
    gran = (granularity or "day").strip().lower()
    if gran not in {"day", "week", "month"}:
        raise ClientError("VALIDATION_ERROR", "Invalid granularity", 422)

    revenue = (
        _completed_qs(scope, since=since, until=until).aggregate(
            s=Coalesce(Sum("total"), Decimal("0"))
        )["s"]
        or ZERO
    )
    prev_revenue = (
        _completed_qs(scope, since=prev_since, until=prev_until).aggregate(
            s=Coalesce(Sum("total"), Decimal("0"))
        )["s"]
        or ZERO
    )
    orders_n = Order.objects.filter(
        **_store_kw(scope), created_at__gte=since, created_at__lt=until
    ).count()
    prev_orders = Order.objects.filter(
        **_store_kw(scope), created_at__gte=prev_since, created_at__lt=prev_until
    ).count()

    if gran == "day":
        labels, series = _series_daily(
            scope,
            since=since,
            until=until,
            first_day=first_day,
            days=days,
            reporting_tz=reporting_tz,
        )
    else:
        trunc = TruncWeek if gran == "week" else TruncMonth
        rows = (
            _completed_qs(scope, since=since, until=until)
            .annotate(bucket=trunc("created_at", tzinfo=reporting_tz))
            .values("bucket")
            .annotate(s=Coalesce(Sum("total"), Decimal("0")))
            .order_by("bucket")
        )
        by_bucket: dict[Any, Decimal] = {}
        for r in rows:
            bucket = r["bucket"]
            key = bucket.date() if hasattr(bucket, "date") else bucket
            by_bucket[key] = r["s"] or ZERO
        labels = []
        series = []
        cursor = first_day
        end = first_day + timedelta(days=days)
        while cursor < end:
            if gran == "week":
                bucket_key = cursor - timedelta(days=cursor.weekday())
                step = 7
            else:
                bucket_key = cursor.replace(day=1)
                if cursor.month == 12:
                    step_date = cursor.replace(year=cursor.year + 1, month=1, day=1)
                else:
                    step_date = cursor.replace(month=cursor.month + 1, day=1)
                step = (step_date - cursor).days
            if not labels or labels[-1] != bucket_key.isoformat():
                labels.append(bucket_key.isoformat())
                series.append(money_str(by_bucket.get(bucket_key, ZERO)))
            cursor = cursor + timedelta(days=max(step, 1))
        if not labels:
            labels, series = _series_daily(
                scope,
                since=since,
                until=until,
                first_day=first_day,
                days=min(days, 14),
                reporting_tz=reporting_tz,
            )

    status_rows = (
        Order.objects.filter(**_store_kw(scope), created_at__gte=since, created_at__lt=until)
        .values("status")
        .annotate(c=Count("id"))
    )
    by_status = {r["status"]: int(r["c"]) for r in status_rows}
    total_status = sum(by_status.values())
    denom = total_status or 1
    statuses = [
        {"key": key, "percent": round(100 * by_status.get(key, 0) / denom)}
        for key in (
            Order.Status.NEW,
            Order.Status.CONFIRMED,
            Order.Status.ASSEMBLING,
            Order.Status.DELIVERING,
            Order.Status.COMPLETED,
            Order.Status.CANCELLED,
        )
    ]
    if total_status == 0:
        statuses = []

    recent = list(
        Order.objects.select_related("customer", "store")
        .filter(**_store_kw(scope))
        .order_by("-created_at", "-id")[:8]
    )

    return {
        "kpis": [
            _kpi("revenue", money_str(revenue), pct_delta(revenue, prev_revenue), amount=True),
            _kpi("orders", str(orders_n), pct_delta(orders_n, prev_orders)),
            _kpi(
                "completed",
                str(by_status.get(Order.Status.COMPLETED, 0)),
                "0%",
            ),
            _kpi(
                "cancelled",
                str(by_status.get(Order.Status.CANCELLED, 0)),
                "0%",
            ),
        ],
        "dynamics": {
            "value": money_str(revenue),
            "delta": pct_delta(revenue, prev_revenue),
            "labels": labels,
            "series": series,
        },
        "statuses": statuses,
        "statuses_total": total_status,
        "recent_orders": [_serialize_recent_order_platform(o) for o in recent],
        **_reporting_meta(reporting_tz),
    }


def analytics_products_multi(
    store_ids: list[int],
    *,
    period: str | None = None,
    table: str | None = None,
    reporting_tz: ZoneInfo,
) -> dict[str, Any]:
    empty = {
        "kpis": [],
        "dynamics": {"value": "0", "delta": "0%", "labels": [], "series": []},
        "categories": [],
        "categories_total": 0,
        "top": [],
        "table_rows": [],
        **_reporting_meta(reporting_tz),
    }
    if not store_ids:
        return empty

    scope: StoreScope = store_ids
    _period_key, since, until, prev_since, prev_until, days, first_day = _period_window(
        period, reporting_tz=reporting_tz
    )
    table_key = (table or "profitable").strip().lower()
    if table_key not in {"profitable", "unpopular", "low_stock"}:
        raise ClientError("VALIDATION_ERROR", "Invalid table", 422)

    sold_n = (
        OrderItem.objects.filter(
            **_order_item_store_kw(scope),
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=since,
            order__created_at__lt=until,
        ).aggregate(q=Coalesce(Sum("quantity"), 0))["q"]
        or 0
    )
    prev_sold = (
        OrderItem.objects.filter(
            **_order_item_store_kw(scope),
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=prev_since,
            order__created_at__lt=prev_until,
        ).aggregate(q=Coalesce(Sum("quantity"), 0))["q"]
        or 0
    )
    revenue = (
        OrderItem.objects.filter(
            **_order_item_store_kw(scope),
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=since,
            order__created_at__lt=until,
        ).aggregate(s=Coalesce(Sum("line_total"), Decimal("0")))["s"]
        or ZERO
    )
    products_n = (
        Product.objects.filter(**_store_kw(scope))
        .exclude(status=Product.Status.ARCHIVED)
        .count()
    )
    low_stock_n = (
        Product.objects.filter(
            **_store_kw(scope),
            stock__gte=_LOW_STOCK_MIN,
            stock__lte=_LOW_STOCK_MAX,
        )
        .exclude(status=Product.Status.ARCHIVED)
        .count()
    )

    sold_rows = (
        OrderItem.objects.filter(
            **_order_item_store_kw(scope),
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=since,
            order__created_at__lt=until,
        )
        .annotate(day=TruncDate("order__created_at", tzinfo=reporting_tz))
        .values("day")
        .annotate(q=Coalesce(Sum("quantity"), 0))
    )
    sold_by_day: dict[date, int] = {}
    for r in sold_rows:
        bucket = r["day"]
        if hasattr(bucket, "date"):
            bucket = bucket.date()
        sold_by_day[bucket] = int(r["q"] or 0)
    dynamics_labels = [(first_day + timedelta(days=i)).isoformat() for i in range(days)]
    dynamics_series = [str(sold_by_day.get(first_day + timedelta(days=i), 0)) for i in range(days)]

    cat_rows = list(
        OrderItem.objects.filter(
            **_order_item_store_kw(scope),
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=since,
            order__created_at__lt=until,
        )
        .exclude(category_name="")
        .values("category_name")
        .annotate(qty=Coalesce(Sum("quantity"), 0))
        .order_by("-qty")
    )
    total_qty = sum(int(r["qty"] or 0) for r in cat_rows)
    tones = ["#3b82f6", "#22c55e", "#f59e0b", "#ef4444", "#0ea5e9", "#64748b"]
    categories: list[dict[str, Any]] = []
    if total_qty > 0:
        categories = [
            {
                "label": r["category_name"] or "Other",
                "percent": round(100 * int(r["qty"] or 0) / total_qty),
                "tone": tones[i % len(tones)],
            }
            for i, r in enumerate(cat_rows[:6])
        ]

    top_rows = (
        OrderItem.objects.filter(
            **_order_item_store_kw(scope),
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=since,
            order__created_at__lt=until,
            product_id__isnull=False,
        )
        .values("product_id")
        .annotate(
            name=Max("name"),
            tone=Max("tone"),
            sold=Coalesce(Sum("quantity"), 0),
        )
        .order_by("-sold")[:5]
    )
    top_cover_map = _cover_url_by_product_ids(
        [int(r["product_id"]) for r in top_rows if r.get("product_id")]
    )
    top = [
        {
            "id": int(r["product_id"]),
            "name": r["name"] or "—",
            "sold": int(r["sold"] or 0),
            "tone": r["tone"] or None,
            **top_cover_map.get(int(r["product_id"]), _NO_COVER),
        }
        for r in top_rows
    ]

    sold_by_product = {
        r["product_id"]: r
        for r in OrderItem.objects.filter(
            **_order_item_store_kw(scope),
            order__status=Order.Status.COMPLETED,
            order__created_at__gte=since,
            order__created_at__lt=until,
            product_id__isnull=False,
        )
        .values("product_id")
        .annotate(sold=Coalesce(Sum("quantity"), 0), revenue=Coalesce(Sum("line_total"), Decimal("0")))
    }

    products = list(
        Product.objects.filter(**_store_kw(scope))
        .exclude(status=Product.Status.ARCHIVED)
        .select_related("cover")
        .order_by("name", "id")
    )

    table_rows: list[dict[str, Any]] = []
    if table_key == "low_stock":
        for p in sorted(products, key=lambda x: x.stock):
            if p.stock < _LOW_STOCK_MIN or p.stock > _LOW_STOCK_MAX:
                continue
            if p.stock >= _UNLIMITED_STOCK_THRESHOLD:
                continue
            meta = sold_by_product.get(p.id, {})
            table_rows.append(
                {
                    "id": p.id,
                    "name": p.name,
                    "sku": p.sku,
                    "sold": int(meta.get("sold") or 0),
                    "revenue": money_str(meta.get("revenue") or ZERO),
                    "stock": p.stock,
                    "tone": p.tone or None,
                    **_cover_fields(p),
                }
            )
            if len(table_rows) >= 20:
                break
    elif table_key == "unpopular":
        sold_products = [p for p in products if int(sold_by_product.get(p.id, {}).get("sold") or 0) > 0]
        ranked = sorted(
            sold_products,
            key=lambda p: (
                int(sold_by_product.get(p.id, {}).get("sold") or 0),
                Decimal(str(sold_by_product.get(p.id, {}).get("revenue") or 0)),
            ),
        )[:20]
        for p in ranked:
            meta = sold_by_product.get(p.id, {})
            table_rows.append(
                {
                    "id": p.id,
                    "name": p.name,
                    "sku": p.sku,
                    "sold": int(meta.get("sold") or 0),
                    "revenue": money_str(meta.get("revenue") or ZERO),
                    "stock": p.stock,
                    "tone": p.tone or None,
                    **_cover_fields(p),
                }
            )
    else:
        sold_products = [
            p
            for p in products
            if Decimal(str(sold_by_product.get(p.id, {}).get("revenue") or 0)) > 0
        ]
        ranked = sorted(
            sold_products,
            key=lambda p: Decimal(str(sold_by_product.get(p.id, {}).get("revenue") or 0)),
            reverse=True,
        )[:20]
        for p in ranked:
            meta = sold_by_product.get(p.id, {})
            table_rows.append(
                {
                    "id": p.id,
                    "name": p.name,
                    "sku": p.sku,
                    "sold": int(meta.get("sold") or 0),
                    "revenue": money_str(meta.get("revenue") or ZERO),
                    "stock": p.stock,
                    "tone": p.tone or None,
                    **_cover_fields(p),
                }
            )

    return {
        "kpis": [
            _kpi("sold", str(int(sold_n)), pct_delta(sold_n, prev_sold)),
            _kpi("revenue", money_str(revenue), "0%", amount=True),
            _kpi("products", str(products_n), "0%"),
            _kpi("low_stock", str(low_stock_n), "0%"),
        ],
        "dynamics": {
            "value": str(int(sold_n)),
            "delta": pct_delta(sold_n, prev_sold),
            "labels": dynamics_labels,
            "series": dynamics_series,
        },
        "categories": categories,
        "categories_total": int(sold_n),
        "top": top,
        "table_rows": table_rows,
        **_reporting_meta(reporting_tz),
    }


def analytics_customers_multi(
    store_ids: list[int],
    *,
    period: str | None = None,
    series: str | None = None,
    reporting_tz: ZoneInfo,
) -> dict[str, Any]:
    empty = {
        "kpis": [],
        "series": {"labels": [], "values": []},
        "dynamics": {"value": "0", "delta": "0%", "labels": [], "series": []},
        "types": [],
        "top_customers": [],
        **_reporting_meta(reporting_tz),
    }
    if not store_ids:
        return empty

    scope: StoreScope = store_ids
    period_key, since, until, prev_since, prev_until, days, first_day = _period_window(
        period, reporting_tz=reporting_tz
    )
    series_key = (series or "new").strip().lower()
    if series_key not in {"new", "total", "active"}:
        raise ClientError("VALIDATION_ERROR", "Invalid series", 422)

    new_n = StoreCustomer.objects.filter(
        **_store_kw(scope), created_at__gte=since, created_at__lt=until
    ).count()
    prev_new = StoreCustomer.objects.filter(
        **_store_kw(scope), created_at__gte=prev_since, created_at__lt=prev_until
    ).count()
    total_n = StoreCustomer.objects.filter(**_store_kw(scope)).count()
    active_n = StoreCustomer.objects.filter(
        **_store_kw(scope), last_order_at__gte=utc_now() - timedelta(days=30)
    ).count()
    spent = (
        Order.objects.filter(
            **_store_kw(scope),
            status=Order.Status.COMPLETED,
            created_at__gte=since,
            created_at__lt=until,
        ).aggregate(s=Coalesce(Sum("total"), Decimal("0")))["s"]
        or ZERO
    )

    def _day_key(raw) -> date:
        if hasattr(raw, "date"):
            return raw.date()
        return raw

    if series_key == "new":
        rows = (
            StoreCustomer.objects.filter(**_store_kw(scope), created_at__gte=since, created_at__lt=until)
            .annotate(day=TruncDate("created_at", tzinfo=reporting_tz))
            .values("day")
            .annotate(c=Count("id"))
        )
        by_day = {_day_key(r["day"]): int(r["c"]) for r in rows}
        labels = [(first_day + timedelta(days=i)).isoformat() for i in range(days)]
        values = [by_day.get(first_day + timedelta(days=i), 0) for i in range(days)]
    elif series_key == "active":
        rows = (
            Order.objects.filter(**_store_kw(scope), created_at__gte=since, created_at__lt=until)
            .annotate(day=TruncDate("created_at", tzinfo=reporting_tz))
            .values("day")
            .annotate(c=Count("customer_id", distinct=True))
        )
        by_day = {_day_key(r["day"]): int(r["c"]) for r in rows}
        labels = [(first_day + timedelta(days=i)).isoformat() for i in range(days)]
        values = [by_day.get(first_day + timedelta(days=i), 0) for i in range(days)]
    else:
        before = StoreCustomer.objects.filter(**_store_kw(scope), created_at__lt=since).count()
        rows = (
            StoreCustomer.objects.filter(**_store_kw(scope), created_at__gte=since, created_at__lt=until)
            .annotate(day=TruncDate("created_at", tzinfo=reporting_tz))
            .values("day")
            .annotate(c=Count("id"))
        )
        by_day = {_day_key(r["day"]): int(r["c"]) for r in rows}
        labels = []
        values = []
        running = before
        for i in range(days):
            day = first_day + timedelta(days=i)
            running += by_day.get(day, 0)
            labels.append(day.isoformat())
            values.append(running)

    blocked_n = StoreCustomer.objects.filter(**_store_kw(scope), is_blocked=True).count()
    frozen_n = StoreCustomer.objects.filter(
        **_store_kw(scope), is_frozen=True, is_blocked=False
    ).count()
    new_type_n = StoreCustomer.objects.filter(
        **_store_kw(scope),
        created_at__gte=since,
        created_at__lt=until,
        is_blocked=False,
        is_frozen=False,
    ).count()
    active_type_n = max(0, total_n - blocked_n - frozen_n - new_type_n)

    def _type_percent(count: int) -> int:
        if total_n <= 0:
            return 0
        return max(0, min(100, round(100 * count / total_n)))

    types: list[dict[str, Any]] = []
    if total_n > 0:
        types = [
            {"key": "new", "percent": _type_percent(new_type_n), "tone": "#3b82f6"},
            {"key": "active", "percent": _type_percent(active_type_n), "tone": "#22c55e"},
            {"key": "frozen", "percent": _type_percent(frozen_n), "tone": "#f59e0b"},
            {"key": "blocked", "percent": _type_percent(blocked_n), "tone": "#ef4444"},
        ]

    top_rows = (
        Order.objects.filter(
            **_store_kw(scope),
            status=Order.Status.COMPLETED,
            created_at__gte=since,
            created_at__lt=until,
            customer_id__isnull=False,
        )
        .values("customer_id", "customer__display_name")
        .annotate(
            orders=Count("id"),
            spent=Coalesce(Sum("total"), Decimal("0")),
        )
        .order_by("-spent")[:5]
    )
    tones = ["#3b82f6", "#22c55e", "#f59e0b", "#ef4444", "#0ea5e9"]
    top_customers: list[dict[str, Any]] = []
    for i, row in enumerate(top_rows):
        name = (row["customer__display_name"] or "").strip() or "—"
        parts = [p for p in name.split() if p]
        initials = "".join(p[0] for p in parts[:2]).upper() or name[:1].upper() or "?"
        orders_c = int(row["orders"] or 0)
        spent_v = row["spent"] or ZERO
        avg_v = (spent_v / Decimal(orders_c)) if orders_c else ZERO
        top_customers.append(
            {
                "id": int(row["customer_id"]),
                "name": name,
                "initials": initials,
                "tone": tones[i % len(tones)],
                "orders": orders_c,
                "spent": money_str(spent_v),
                "avg": money_str(avg_v),
            }
        )

    return {
        "kpis": [
            _kpi("new", str(new_n), pct_delta(new_n, prev_new)),
            _kpi("total", str(total_n), "0%"),
            _kpi("active", str(active_n), "0%"),
            _kpi("spent", money_str(spent), "0%", amount=True),
        ],
        "series": {"labels": labels, "values": values},
        "dynamics": {
            "value": str(
                new_n if series_key == "new" else active_n if series_key == "active" else total_n
            ),
            "delta": pct_delta(new_n, prev_new) if series_key == "new" else "0%",
            "labels": labels,
            "series": [str(v) for v in values],
        },
        "types": types,
        "top_customers": top_customers,
        **_reporting_meta(reporting_tz),
    }
