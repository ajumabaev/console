"""Dev helper: seed sample catalog/orders for the first store if empty."""

from __future__ import annotations

import logging
from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.utils.text import slugify

from .bot_services import ensure_bot
from .media_services import product_cover_url
from .models import (
    Category,
    CustomerActivity,
    CustomerSession,
    Invoice,
    Notification,
    Order,
    OrderItem,
    OrderStatusEvent,
    Product,
    Store,
    StoreCustomer,
    StoreMembership,
    StoreSubscription,
)
from .money import ZERO
from .notification_services import ensure_prefs
from .period import utc_now

logger = logging.getLogger(__name__)

_PIPELINE = (
    Order.Status.NEW,
    Order.Status.CONFIRMED,
    Order.Status.ASSEMBLING,
    Order.Status.DELIVERING,
    Order.Status.COMPLETED,
)


def _seed_status_events(order: Order, *, status: str, created_at, now) -> None:
    """Write plausible status timeline for a demo order."""
    _ = now
    if status == Order.Status.CANCELLED:
        # Cancel only after confirm — never from bare "new".
        OrderStatusEvent.objects.bulk_create(
            [
                OrderStatusEvent(
                    order=order, status=Order.Status.NEW, created_at=created_at
                ),
                OrderStatusEvent(
                    order=order,
                    status=Order.Status.CONFIRMED,
                    created_at=created_at + timedelta(minutes=30),
                ),
                OrderStatusEvent(
                    order=order,
                    status=Order.Status.CANCELLED,
                    created_at=created_at + timedelta(hours=1),
                    from_status=Order.Status.CONFIRMED,
                ),
            ]
        )
        return
    if status not in _PIPELINE:
        OrderStatusEvent.objects.create(
            order=order, status=status, created_at=created_at
        )
        return
    end_idx = _PIPELINE.index(status)
    events: list[OrderStatusEvent] = []
    for i, step in enumerate(_PIPELINE[: end_idx + 1]):
        at = (
            created_at
            if end_idx == 0
            else created_at + timedelta(minutes=30 * i)
        )
        events.append(OrderStatusEvent(order=order, status=step, created_at=at))
    OrderStatusEvent.objects.bulk_create(events)


def _seed_customer_activities(
    store: Store,
    *,
    customers: list[StoreCustomer],
    products: dict[str, Product],
    cats: dict[str, Category],
    now,
) -> None:
    """Extra browse/cart/login events for the activity tab demo."""
    if not customers:
        return
    apparel = cats.get("Apparel")
    electronics = cats.get("Electronics")
    hoodie = products.get("SB-1002")
    headphones = products.get("SB-1001")
    rows: list[CustomerActivity] = []
    specs = (
        (customers[0], CustomerActivity.Kind.LOGIN, "macOS · Tashkent", 3),
        (customers[0], CustomerActivity.Kind.CATEGORY_VIEWED, apparel.name if apparel else "Apparel", 5),
        (customers[0], CustomerActivity.Kind.PRODUCT_VIEWED, hoodie.name if hoodie else "Hoodie", 4),
        (customers[0], CustomerActivity.Kind.CART_ADDED, f"{hoodie.name if hoodie else 'Hoodie'} x 3", 3),
        (customers[0], CustomerActivity.Kind.PRODUCT_VIEWED, headphones.name if headphones else "Headphones", 55),
        (customers[1], CustomerActivity.Kind.LOGIN, "iOS", 8),
        (customers[1], CustomerActivity.Kind.CATEGORY_VIEWED, electronics.name if electronics else "Electronics", 7),
        (customers[1], CustomerActivity.Kind.PRODUCT_VIEWED, headphones.name if headphones else "Headphones", 7),
        (customers[1], CustomerActivity.Kind.CART_ADDED, f"{headphones.name if headphones else 'Headphones'} x 1", 6),
        (customers[2], CustomerActivity.Kind.LOGIN, "Android · Samarkand", 22),
        (customers[2], CustomerActivity.Kind.PRODUCT_VIEWED, hoodie.name if hoodie else "Hoodie", 21),
    )
    for customer, kind, detail, hours_ago in specs:
        rows.append(
            CustomerActivity(
                store=store,
                customer=customer,
                kind=kind,
                detail=detail,
                created_at=now - timedelta(hours=hours_ago),
            )
        )
    CustomerActivity.objects.bulk_create(rows)


def _seed_customer_sessions(store: Store, *, customers: list[StoreCustomer], now) -> None:
    if not customers:
        return
    seen_updates: list[StoreCustomer] = []
    sessions: list[CustomerSession] = []
    specs = (
        (0, "demo-web-01", "macOS", "desktop", "185.12.0.1", "Tashkent", 180, 4),
        (1, "demo-tg-02", "iOS", "mobile", "10.0.0.8", "", 360, 45),
        (2, "demo-web-03", "Android", "mobile", "192.168.1.42", "Samarkand", 720, 120),
    )
    for idx, sid, label, dtype, ip, loc, started_min_ago, active_min_ago in specs:
        if idx >= len(customers):
            break
        customer = customers[idx]
        started_at = now - timedelta(minutes=started_min_ago)
        last_active_at = now - timedelta(minutes=active_min_ago)
        customer.last_seen_at = last_active_at
        seen_updates.append(customer)
        sessions.append(
            CustomerSession(
                store=store,
                customer=customer,
                client_session_id=sid,
                device_label=label,
                device_type=dtype,
                ip_address=ip,
                location=loc,
                started_at=started_at,
                last_active_at=last_active_at,
            )
        )
    if seen_updates:
        StoreCustomer.objects.bulk_update(seen_updates, ["last_seen_at"])
    if sessions:
        CustomerSession.objects.bulk_create(sessions)


SAMPLE_CATEGORIES = (
    ("Electronics", 1),
    ("Apparel", 2),
    ("Home", 3),
    ("Accessories", 4),
)

SAMPLE_PRODUCTS = (
    ("Wireless Headphones Pro", "SB-1001", "Electronics", "890000", 24, "active", "#3b82f6"),
    ("Cotton Oversize Hoodie", "SB-1002", "Apparel", "450000", 12, "active", "#22c55e"),
    ("Minimal Desk Lamp", "SB-1003", "Home", "320000", 0, "out_of_stock", "#f59e0b"),
    ("Leather Crossbody Bag", "SB-1004", "Accessories", "670000", 8, "active", "#ef4444"),
    ("Sport Running Shoes", "SB-1005", "Apparel", "1100000", 5, "active", "#0ea5e9"),
    ("USB-C Hub 7-in-1", "SB-1006", "Electronics", "280000", 18, "active", "#64748b"),
)

SAMPLE_CUSTOMERS = (
    ("Bekzod U.", "bekzod_uz", "+998901112233", 1001),
    ("Madina K.", "madina_k", "+998901112244", 1002),
    ("Jasur T.", "jasur_t", "+998901112255", 1003),
    ("Nilufar A.", "nilufar_a", "", 1004),
    ("Sardor M.", "sardor_m", "+998901112266", 1005),
)


@transaction.atomic
def seed_store_demo(store: Store) -> bool:
    """Return True if seed data was created."""
    if Product.objects.filter(store_id=store.id).exists() or Order.objects.filter(store_id=store.id).exists():
        return False

    cats: dict[str, Category] = {}
    for name, sort in SAMPLE_CATEGORIES:
        cats[name] = Category.objects.create(
            store=store,
            name=name,
            slug=slugify(name) or f"cat-{sort}",
            sort_order=sort,
            is_active=True,
        )

    products: dict[str, Product] = {}
    for name, sku, cat_name, price, stock, status, tone in SAMPLE_PRODUCTS:
        products[sku] = Product.objects.create(
            store=store,
            category=cats.get(cat_name),
            name=name,
            sku=sku,
            price=Decimal(price),
            stock=stock,
            status=status,
            tone=tone,
        )

    customers: list[StoreCustomer] = []
    now = utc_now()
    for i, (display, username, phone, tg) in enumerate(SAMPLE_CUSTOMERS):
        parts = display.split(None, 1)
        first = parts[0] if parts else display
        last = parts[1] if len(parts) > 1 else ""
        customers.append(
            StoreCustomer.objects.create(
                store=store,
                first_name=first,
                last_name=last,
                display_name=display,
                username=username,
                phone=phone,
                telegram_id=tg,
                last_order_at=now - timedelta(hours=2 + i * 8),
            )
        )

    from .public_refs import format_public_ref, public_ref_prefix

    ref_prefix = public_ref_prefix(store)
    # Create oldest first so id order matches seq (…-0001 … …-0006).
    order_specs = (
        (format_public_ref(ref_prefix, 1), customers[0], Order.Status.COMPLETED, [("SB-1001", 1), ("SB-1002", 1)], 50),
        (format_public_ref(ref_prefix, 2), customers[4], Order.Status.COMPLETED, [("SB-1003", 1), ("SB-1006", 2)], 40),
        (format_public_ref(ref_prefix, 3), customers[3], Order.Status.CANCELLED, [("SB-1005", 1)], 28),
        (format_public_ref(ref_prefix, 4), customers[2], Order.Status.COMPLETED, [("SB-1002", 2), ("SB-1006", 1)], 20),
        (format_public_ref(ref_prefix, 5), customers[1], Order.Status.COMPLETED, [("SB-1001", 1)], 6),
        (format_public_ref(ref_prefix, 6), customers[0], Order.Status.ASSEMBLING, [("SB-1002", 1), ("SB-1004", 1)], 2),
    )

    for number, customer, status, lines, hours_ago in order_specs:
        created_at = now - timedelta(hours=hours_ago)
        total = Decimal("0")
        order = Order(
            store=store,
            customer=customer,
            number=number,
            status=status,
            currency=store.currency or "UZS",
            total=Decimal("0"),
            customer_display_name=(customer.display_name or "")[:200],
            customer_username=(customer.username or "")[:64],
            customer_phone=(customer.phone or "")[:32],
            customer_email="",
            delivery_method="",
            delivery_address="",
            delivery_cost=ZERO,
            delivery_date=None,
        )
        order.save()
        Order.objects.filter(pk=order.pk).update(created_at=created_at, updated_at=created_at)
        for sku, qty in lines:
            product = products[sku]
            line_total = (product.price * qty).quantize(Decimal("0.01"))
            total += line_total
            category = product.category
            OrderItem.objects.create(
                order=order,
                product=product,
                name=product.name,
                sku=product.sku or "",
                category_name=(category.name if category is not None else "") or "",
                category_id_snapshot=product.category_id,
                image_url=product_cover_url(product)[:512],
                variant_label="",
                discount_amount=ZERO,
                quantity=qty,
                unit_price=product.price,
                line_total=line_total,
                tone=product.tone,
            )
        Order.objects.filter(pk=order.pk).update(total=total)
        _seed_status_events(order, status=status, created_at=created_at, now=now)
        CustomerActivity.objects.create(
            store=store,
            customer=customer,
            kind=CustomerActivity.Kind.ORDER_CREATED,
            detail=f"№{number}",
            created_at=created_at,
        )
        if customer.last_order_at is None or created_at > customer.last_order_at:
            StoreCustomer.objects.filter(pk=customer.pk).update(last_order_at=created_at)

    _seed_customer_activities(store, customers=customers, products=products, cats=cats, now=now)
    _seed_customer_sessions(store, customers=customers[:3], now=now)

    ensure_bot(store)
    Store.objects.filter(pk=store.pk).update(
        setup_completed=True,
        notify_telegram="storebox_demo",
        description=store.description or "Demo storefront",
        payout_card_last4="4242",
        payout_card_brand="uzcard",
        payout_holder_first_name="Demo",
        payout_holder_last_name="Owner",
    )
    ensure_demo_billing_and_notifications(store, customers=customers)
    logger.info("seed_demo_created store_id=%s", store.id)
    return True


def ensure_customer_tracking_demo(store: Store) -> None:
    """Backfill activity/session demo rows when catalog seed was already applied."""
    customers = list(StoreCustomer.objects.filter(store_id=store.id).order_by("id")[:5])
    if not customers:
        return
    now = utc_now()
    products = {
        p.sku: p for p in Product.objects.filter(store_id=store.id, sku__in=("SB-1001", "SB-1002"))
    }
    cats = {
        c.name: c
        for c in Category.objects.filter(store_id=store.id, name__in=("Apparel", "Electronics"))
    }
    if not CustomerActivity.objects.filter(store_id=store.id).exclude(
        kind=CustomerActivity.Kind.ORDER_CREATED
    ).exists():
        _seed_customer_activities(
            store, customers=customers, products=products, cats=cats, now=now
        )
    if not CustomerSession.objects.filter(store_id=store.id).exists():
        _seed_customer_sessions(store, customers=customers[:3], now=now)


def ensure_demo_billing_and_notifications(
    store: Store,
    *,
    customers: list[StoreCustomer] | None = None,
) -> None:
    now = utc_now()
    sub, _ = StoreSubscription.objects.get_or_create(
        store=store,
        defaults={
            "plan_code": StoreSubscription.PlanCode.BUSINESS,
            "status": StoreSubscription.Status.ACTIVE,
            "active_until": now + timedelta(days=30),
            "start_used": True,
        },
    )
    if sub.status != StoreSubscription.Status.ACTIVE:
        sub.plan_code = StoreSubscription.PlanCode.BUSINESS
        sub.status = StoreSubscription.Status.ACTIVE
        sub.active_until = now + timedelta(days=30)
        sub.start_used = True
        sub.save(update_fields=["plan_code", "status", "active_until", "start_used", "updated_at"])

    if not Invoice.objects.filter(store_id=store.id).exists():
        Invoice.objects.create(
            store=store,
            date=(now - timedelta(days=30)).date(),
            type=Invoice.Type.SUBSCRIPTION,
            reference=format_public_ref(ref_prefix, 1),
            status=Invoice.Status.PAID,
            amount=Decimal("0.00"),
            currency=store.currency or "UZS",
            plan_code=StoreSubscription.PlanCode.START,
            plan_name="Start",
            tax_amount=ZERO,
            discount_amount=ZERO,
            total_amount=ZERO,
            payee_name="StoreBox",
            payee_details="",
            is_latest=False,
        )
        Invoice.objects.create(
            store=store,
            date=now.date(),
            type=Invoice.Type.SUBSCRIPTION,
            reference=format_public_ref(ref_prefix, 2),
            status=Invoice.Status.PAID,
            amount=Decimal("99000.00"),
            currency=store.currency or "UZS",
            plan_code=StoreSubscription.PlanCode.BUSINESS,
            plan_name="Business",
            tax_amount=ZERO,
            discount_amount=ZERO,
            total_amount=Decimal("99000.00"),
            payee_name="StoreBox",
            payee_details="",
            is_latest=True,
        )

    owner = (
        StoreMembership.objects.filter(
            store_id=store.id,
            role=StoreMembership.Role.OWNER,
            is_active=True,
        )
        .select_related("user")
        .first()
    )
    if owner is not None:
        ensure_prefs(owner.user)
        if not Notification.objects.filter(store_id=store.id).exists():
            first_order = Order.objects.filter(store_id=store.id).order_by("-created_at").first()
            first_customer = (customers[0] if customers else None) or StoreCustomer.objects.filter(
                store_id=store.id
            ).order_by("id").first()
            order_number = first_order.number if first_order else format_public_ref(ref_prefix, 6)
            rows = [
                Notification(
                    store=store,
                    user=owner.user,
                    kind=Notification.Kind.ORDER,
                    title=f"New order {order_number}",
                    title_key="new_order",
                    title_params={"number": order_number},
                    href=f"/dashboard/orders?id={first_order.id}" if first_order else "/dashboard/orders",
                    important=True,
                ),
                Notification(
                    store=store,
                    user=owner.user,
                    kind=Notification.Kind.STOCK,
                    title="Low stock: Minimal Desk Lamp",
                    title_key="low_stock",
                    title_params={"product_name": "Minimal Desk Lamp"},
                    href="/dashboard/products",
                    important=True,
                ),
            ]
            if first_customer is not None:
                rows.append(
                    Notification(
                        store=store,
                        user=owner.user,
                        kind=Notification.Kind.CUSTOMER,
                        title=f"New customer {first_customer.display_name}",
                        title_key="new_customer",
                        title_params={"customer_name": first_customer.display_name},
                        href=f"/dashboard/customers?id={first_customer.id}",
                        important=False,
                    )
                )
            Notification.objects.bulk_create(rows)


def seed_first_store_if_empty() -> bool:
    store = Store.objects.order_by("id").first()
    if store is None:
        return False
    created = seed_store_demo(store)
    if not created:
        ensure_customer_tracking_demo(store)
        ensure_demo_billing_and_notifications(store)
    return created
