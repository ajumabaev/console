"""Orders, customers, and dashboard overview services."""

from __future__ import annotations

from datetime import timedelta
from decimal import Decimal
from typing import Any

from django.db import transaction
from django.db.models import Count, Prefetch, Q, Sum
from django.db.models.functions import Coalesce

from .exceptions import ClientError
from .models import Order, OrderItem, Product, Store, StoreBot, StoreCustomer
from .money import ZERO, money_str
from .notification_services import notify_new_customer, notify_new_order
from .pagination import list_envelope, paginate_queryset
from .period import iso_dt, parse_period, pct_delta, utc_now


def customer_status(*, orders_count: int, last_order_at) -> str:
    if orders_count >= 10:
        return "regular"
    if last_order_at is not None and last_order_at >= utc_now() - timedelta(days=30):
        return "active"
    return "inactive"


def serialize_order_list(order: Order) -> dict[str, Any]:
    products = [
        {"name": item.name, "qty": item.quantity, "tone": item.tone or None}
        for item in order.items.all()
    ]
    return {
        "id": order.id,
        "number": order.number,
        "customer_name": order.customer.display_name,
        "customer_username": order.customer.username or "",
        "total": money_str(order.total),
        "status": order.status,
        "created_at": iso_dt(order.created_at),
        "products": products,
    }


def serialize_order_detail(order: Order) -> dict[str, Any]:
    return {
        "id": order.id,
        "number": order.number,
        "status": order.status,
        "currency": order.currency,
        "total": money_str(order.total),
        "created_at": iso_dt(order.created_at),
        "updated_at": iso_dt(order.updated_at),
        "customer": {
            "id": order.customer.id,
            "display_name": order.customer.display_name,
            "username": order.customer.username or "",
            "phone": order.customer.phone or None,
        },
        "items": [
            {
                "id": item.id,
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


def _orders_base_qs(store_id: int):
    return (
        Order.objects.filter(store_id=store_id)
        .select_related("customer")
        .prefetch_related(
            Prefetch("items", queryset=OrderItem.objects.order_by("id")),
        )
    )


def list_orders(
    store: Store,
    *,
    q: str | None = None,
    status: str | None = None,
    period: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    qs = _orders_base_qs(store.id)
    _period_key, since = parse_period(period, allow_all=True, default="all")
    if since is not None:
        qs = qs.filter(created_at__gte=since)

    status_key = (status or "all").strip().lower()
    if status_key in {Order.Status.PROCESSING, Order.Status.COMPLETED, Order.Status.CANCELLED}:
        qs = qs.filter(status=status_key)
    elif status_key not in {"", "all"}:
        raise ClientError("VALIDATION_ERROR", "Invalid status", 422)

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
    order = _orders_base_qs(store.id).filter(pk=order_id).first()
    if order is None:
        raise ClientError("ORDER_NOT_FOUND", "Order not found", 404)
    return serialize_order_detail(order)


@transaction.atomic
def update_order_status(store: Store, order_id: int, *, status: str) -> dict[str, Any]:
    allowed = {Order.Status.PROCESSING, Order.Status.COMPLETED, Order.Status.CANCELLED}
    if status not in allowed:
        raise ClientError("VALIDATION_ERROR", "Invalid status", 422)
    order = _orders_base_qs(store.id).select_for_update().filter(pk=order_id).first()
    if order is None:
        raise ClientError("ORDER_NOT_FOUND", "Order not found", 404)
    order.status = status
    order.save(update_fields=["status", "updated_at"])
    order = _orders_base_qs(store.id).filter(pk=order_id).first()
    assert order is not None
    return serialize_order_detail(order)


def _next_order_number(store_id: int) -> str:
    """Next SB-<n> using max numeric suffix (ids may not match seed numbers)."""
    max_n = 0
    for number in (
        Order.objects.filter(store_id=store_id, number__startswith="SB-")
        .values_list("number", flat=True)
        .iterator(chunk_size=500)
    ):
        suffix = number[3:]
        if suffix.isdigit():
            max_n = max(max_n, int(suffix))
    if max_n > 0:
        return f"SB-{max_n + 1}"
    return f"SB-{store_id}-{utc_now().strftime('%H%M%S')}"


@transaction.atomic
def create_order(
    store: Store,
    *,
    customer_id: int,
    items: list[dict[str, Any]],
    status: str = Order.Status.PROCESSING,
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
        for p in Product.objects.select_for_update().filter(store_id=store.id, id__in=product_ids)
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

    order = Order.objects.create(
        store=store,
        customer=customer,
        number=_next_order_number(store.id),
        status=status if status in {
            Order.Status.PROCESSING,
            Order.Status.COMPLETED,
            Order.Status.CANCELLED,
        } else Order.Status.PROCESSING,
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
    now = utc_now()
    customer.last_order_at = now
    customer.save(update_fields=["last_order_at"])
    notify_new_order(store, order)
    return get_order(store, order.id)


@transaction.atomic
def create_customer(
    store: Store,
    *,
    display_name: str,
    username: str = "",
    phone: str = "",
    telegram_id: int | None = None,
) -> dict[str, Any]:
    name = (display_name or "").strip()
    if not name:
        raise ClientError("VALIDATION_ERROR", "display_name is required", 422)
    customer = StoreCustomer.objects.create(
        store=store,
        display_name=name[:128],
        username=(username or "")[:64],
        phone=(phone or "")[:16],
        telegram_id=telegram_id,
    )
    notify_new_customer(store, customer)
    return get_customer(store, customer.id)


def _customer_aggregates(store_id: int, customer_ids: list[int]) -> dict[int, dict[str, Any]]:
    if not customer_ids:
        return {}
    rows = (
        Order.objects.filter(store_id=store_id, customer_id__in=customer_ids)
        .values("customer_id")
        .annotate(
            orders_count=Count("id"),
            total_spent=Coalesce(Sum("total"), Decimal("0")),
        )
    )
    return {
        int(r["customer_id"]): {
            "orders_count": int(r["orders_count"]),
            "total_spent": r["total_spent"] or ZERO,
        }
        for r in rows
    }


def serialize_customer_list(customer: StoreCustomer, *, orders_count: int, total_spent: Decimal) -> dict[str, Any]:
    return {
        "id": customer.id,
        "display_name": customer.display_name,
        "username": customer.username or "",
        "orders_count": orders_count,
        "total_spent": money_str(total_spent),
        "last_order_at": iso_dt(customer.last_order_at),
        "status": customer_status(orders_count=orders_count, last_order_at=customer.last_order_at),
    }


def serialize_customer_detail(customer: StoreCustomer, *, orders_count: int, total_spent: Decimal) -> dict[str, Any]:
    data = serialize_customer_list(customer, orders_count=orders_count, total_spent=total_spent)
    data.update(
        {
            "phone": customer.phone or None,
            "telegram_id": customer.telegram_id,
            "created_at": iso_dt(customer.created_at),
        }
    )
    return data


def list_customers(
    store: Store,
    *,
    q: str | None = None,
    status: str | None = None,
    period: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    qs = StoreCustomer.objects.filter(store_id=store.id)
    _period_key, since = parse_period(period, allow_all=True, default="all")
    if since is not None:
        qs = qs.filter(Q(last_order_at__gte=since) | Q(created_at__gte=since))

    if q:
        term = q.strip()
        qs = qs.filter(
            Q(display_name__icontains=term)
            | Q(username__icontains=term)
            | Q(phone__icontains=term)
        )

    status_key = (status or "all").strip().lower()
    if status_key not in {"", "all", "regular", "active", "inactive"}:
        raise ClientError("VALIDATION_ERROR", "Invalid status", 422)

    qs = qs.order_by("-last_order_at", "-id")
    all_ids = list(qs.values_list("id", flat=True))
    aggs = _customer_aggregates(store.id, all_ids)

    filtered: list[StoreCustomer] = []
    customers_by_id = {c.id: c for c in StoreCustomer.objects.filter(id__in=all_ids)}
    for cid in all_ids:
        customer = customers_by_id.get(cid)
        if customer is None:
            continue
        meta = aggs.get(cid, {"orders_count": 0, "total_spent": ZERO})
        st = customer_status(orders_count=meta["orders_count"], last_order_at=customer.last_order_at)
        if status_key in {"", "all"} or st == status_key:
            filtered.append(customer)

    total = len(filtered)
    page = max(1, int(page or 1))
    page_size = min(max(1, int(page_size or 20)), 100)
    offset = (page - 1) * page_size
    page_items = filtered[offset : offset + page_size]
    items = []
    for customer in page_items:
        meta = aggs.get(customer.id, {"orders_count": 0, "total_spent": ZERO})
        items.append(
            serialize_customer_list(
                customer,
                orders_count=meta["orders_count"],
                total_spent=meta["total_spent"],
            )
        )
    return list_envelope(items, total=total, page=page, page_size=page_size)


def get_customer(store: Store, customer_id: int) -> dict[str, Any]:
    customer = StoreCustomer.objects.filter(store_id=store.id, pk=customer_id).first()
    if customer is None:
        raise ClientError("CUSTOMER_NOT_FOUND", "Customer not found", 404)
    aggs = _customer_aggregates(store.id, [customer.id])
    meta = aggs.get(customer.id, {"orders_count": 0, "total_spent": ZERO})
    return serialize_customer_detail(
        customer,
        orders_count=meta["orders_count"],
        total_spent=meta["total_spent"],
    )


def _sum_revenue(store_id: int, *, since=None, until=None, status: str | None = Order.Status.COMPLETED) -> Decimal:
    qs = Order.objects.filter(store_id=store_id)
    if status:
        qs = qs.filter(status=status)
    if since is not None:
        qs = qs.filter(created_at__gte=since)
    if until is not None:
        qs = qs.filter(created_at__lt=until)
    return qs.aggregate(s=Coalesce(Sum("total"), Decimal("0")))["s"] or ZERO


def _count_orders(store_id: int, *, since=None, until=None) -> int:
    qs = Order.objects.filter(store_id=store_id)
    if since is not None:
        qs = qs.filter(created_at__gte=since)
    if until is not None:
        qs = qs.filter(created_at__lt=until)
    return qs.count()


def _sales_chart(store_id: int, *, since, days: int) -> dict[str, list[str]]:
    from django.db.models.functions import TruncDate

    start = since.date() if since else (utc_now() - timedelta(days=6)).date()
    end = start + timedelta(days=days)
    rows = (
        Order.objects.filter(
            store_id=store_id,
            status=Order.Status.COMPLETED,
            created_at__date__gte=start,
            created_at__date__lt=end,
        )
        .annotate(day=TruncDate("created_at"))
        .values("day")
        .annotate(s=Coalesce(Sum("total"), Decimal("0")))
    )
    by_day = {r["day"]: r["s"] or ZERO for r in rows}
    labels: list[str] = []
    values: list[str] = []
    for i in range(days):
        day = start + timedelta(days=i)
        labels.append(day.isoformat())
        values.append(money_str(by_day.get(day, ZERO)))
    return {"labels": labels, "values": values}


def get_overview(store: Store, *, period: str | None = None) -> dict[str, Any]:
    period_key, since = parse_period(period, allow_all=False, default="7d")
    days = {"7d": 7, "30d": 30, "90d": 90}[period_key]
    prev_since = since - timedelta(days=days) if since else None
    prev_until = since

    orders_count = _count_orders(store.id, since=since)
    prev_orders = _count_orders(store.id, since=prev_since, until=prev_until)
    revenue = _sum_revenue(store.id, since=since)
    prev_revenue = _sum_revenue(store.id, since=prev_since, until=prev_until)

    customers_count = StoreCustomer.objects.filter(store_id=store.id)
    if since is not None:
        customers_count = customers_count.filter(created_at__gte=since)
    customers_n = customers_count.count()
    prev_customers = StoreCustomer.objects.filter(store_id=store.id)
    if prev_since is not None and prev_until is not None:
        prev_customers = prev_customers.filter(created_at__gte=prev_since, created_at__lt=prev_until)
    prev_customers_n = prev_customers.count()

    products_count = Product.objects.filter(store_id=store.id).exclude(status=Product.Status.ARCHIVED).count()

    recent = list(_orders_base_qs(store.id).order_by("-created_at", "-id")[:5])
    bot = StoreBot.objects.filter(store_id=store.id).first()

    # Conversion proxy: completed / all orders in period
    orders_qs = Order.objects.filter(store_id=store.id)
    if since is not None:
        orders_qs = orders_qs.filter(created_at__gte=since)
    completed_n = orders_qs.filter(status=Order.Status.COMPLETED).count()
    active_n = orders_qs.exclude(status=Order.Status.CANCELLED).count()
    conversion = "0%"
    conversion_num = Decimal("0")
    if orders_count > 0:
        conversion_num = (Decimal(completed_n) / Decimal(orders_count)) * Decimal("100")
        conversion = f"{format(conversion_num.quantize(Decimal('0.1')), 'f').rstrip('0').rstrip('.')}%"

    prev_orders_qs = Order.objects.filter(store_id=store.id)
    if prev_since is not None and prev_until is not None:
        prev_orders_qs = prev_orders_qs.filter(created_at__gte=prev_since, created_at__lt=prev_until)
    prev_completed_n = prev_orders_qs.filter(status=Order.Status.COMPLETED).count()
    prev_conversion_num = Decimal("0")
    if prev_orders > 0:
        prev_conversion_num = (Decimal(prev_completed_n) / Decimal(prev_orders)) * Decimal("100")
    conversion_delta = pct_delta(conversion_num, prev_conversion_num)

    # Order pipeline funnel (no page-view analytics yet).
    conversion_funnel: list[dict[str, Any]] = []
    if orders_count > 0:
        conversion_funnel = [
            {"key": "orders", "percent": 100},
            {
                "key": "active",
                "percent": round(100 * active_n / orders_count),
            },
            {
                "key": "paid",
                "percent": round(100 * completed_n / orders_count),
            },
        ]

    return {
        "metrics": {
            "orders_count": orders_count,
            "orders_delta_pct": pct_delta(orders_count, prev_orders),
            "revenue": money_str(revenue),
            "revenue_delta_pct": pct_delta(revenue, prev_revenue),
            "customers_count": customers_n,
            "customers_delta_pct": pct_delta(customers_n, prev_customers_n),
            "products_count": products_count,
        },
        "sales_chart": _sales_chart(store.id, since=since, days=days),
        "recent_orders": [serialize_order_list(o) for o in recent],
        "bot": {
            "is_running": bool(bot.is_running) if bot else False,
            "username": (bot.username or None) if bot else None,
        },
        "conversion_pct": conversion,
        "conversion_delta_pct": conversion_delta,
        "conversion_funnel": conversion_funnel,
    }
