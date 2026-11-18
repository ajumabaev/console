"""Dev helper: seed sample catalog/orders for the first store if empty."""

from __future__ import annotations

import logging
from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.utils.text import slugify

from .bot_services import ensure_bot
from .models import (
    Category,
    Invoice,
    Notification,
    Order,
    OrderItem,
    Product,
    Store,
    StoreCustomer,
    StoreMembership,
    StoreSubscription,
)
from .notification_services import ensure_prefs
from .period import utc_now

logger = logging.getLogger(__name__)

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
        customers.append(
            StoreCustomer.objects.create(
                store=store,
                display_name=display,
                username=username,
                phone=phone,
                telegram_id=tg,
                last_order_at=now - timedelta(hours=2 + i * 8),
            )
        )

    order_specs = (
        ("SB-1048", customers[0], Order.Status.PROCESSING, [("SB-1002", 1), ("SB-1004", 1)], 2),
        ("SB-1047", customers[1], Order.Status.COMPLETED, [("SB-1001", 1)], 6),
        ("SB-1046", customers[2], Order.Status.COMPLETED, [("SB-1002", 2), ("SB-1006", 1)], 20),
        ("SB-1045", customers[3], Order.Status.CANCELLED, [("SB-1005", 1)], 28),
        ("SB-1044", customers[4], Order.Status.COMPLETED, [("SB-1003", 1), ("SB-1006", 2)], 40),
        ("SB-1043", customers[0], Order.Status.COMPLETED, [("SB-1001", 1), ("SB-1002", 1)], 50),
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
        )
        order.save()
        Order.objects.filter(pk=order.pk).update(created_at=created_at, updated_at=created_at)
        for sku, qty in lines:
            product = products[sku]
            line_total = (product.price * qty).quantize(Decimal("0.01"))
            total += line_total
            OrderItem.objects.create(
                order=order,
                product=product,
                name=product.name,
                quantity=qty,
                unit_price=product.price,
                line_total=line_total,
                tone=product.tone,
            )
        Order.objects.filter(pk=order.pk).update(total=total)
        if customer.last_order_at is None or created_at > customer.last_order_at:
            StoreCustomer.objects.filter(pk=customer.pk).update(last_order_at=created_at)

    ensure_bot(store)
    Store.objects.filter(pk=store.pk).update(
        setup_completed=True,
        notify_telegram="storebox_demo",
        description=store.description or "Demo storefront",
    )
    ensure_demo_billing_and_notifications(store, customers=customers)
    logger.info("seed_demo_created store_id=%s", store.id)
    return True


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
            reference=f"INV-{store.id}-DEMO-START",
            status=Invoice.Status.PAID,
            amount=Decimal("0.00"),
            currency=store.currency or "UZS",
            is_latest=False,
        )
        Invoice.objects.create(
            store=store,
            date=now.date(),
            type=Invoice.Type.SUBSCRIPTION,
            reference=f"INV-{store.id}-DEMO-BIZ",
            status=Invoice.Status.PAID,
            amount=Decimal("99000.00"),
            currency=store.currency or "UZS",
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
            rows = [
                Notification(
                    store=store,
                    user=owner.user,
                    kind=Notification.Kind.ORDER,
                    title=f"New order {first_order.number}" if first_order else "New order SB-1048",
                    href=f"/dashboard/orders?id={first_order.id}" if first_order else "/dashboard/orders",
                    important=True,
                ),
                Notification(
                    store=store,
                    user=owner.user,
                    kind=Notification.Kind.STOCK,
                    title="Low stock: Minimal Desk Lamp",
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
        ensure_demo_billing_and_notifications(store)
    return created
