from decimal import Decimal
from zoneinfo import ZoneInfo

import pytest

from apps.core.models import (
    CustomerActivity,
    Order,
    Store,
    StoreCustomer,
)
from apps.core.orders_services import get_overview
from apps.core.period import reporting_day_comparison_bounds


@pytest.mark.django_db
def test_overview_conversion_funnel_five_steps_today():
    tz = ZoneInfo("Asia/Tashkent")
    today_since, today_until, _, _ = reporting_day_comparison_bounds(tz)

    store = Store.objects.create(name="Funnel", slug="funnel", status=Store.Status.ACTIVE)
    customer = StoreCustomer.objects.create(
        store=store,
        telegram_id=9001,
        username="buyer",
        display_name="Buyer",
    )
    legacy = StoreCustomer.objects.create(
        store=store,
        telegram_id=9002,
        username="idle",
        display_name="Idle",
    )
    StoreCustomer.objects.filter(pk=legacy.pk).update(created_at=today_since)

    CustomerActivity.objects.create(
        store=store,
        customer=customer,
        kind=CustomerActivity.Kind.PRODUCT_VIEWED,
        payload={},
    )
    CustomerActivity.objects.filter(store=store, customer=customer).update(
        created_at=today_since
    )

    order = Order.objects.create(
        store=store,
        customer=customer,
        number="2001",
        status=Order.Status.COMPLETED,
        total=Decimal("100"),
        customer_display_name="Buyer",
    )
    Order.objects.filter(pk=order.pk).update(created_at=today_since)

    payload = get_overview(store, period="7d", reporting_tz=tz)
    funnel = {row["key"]: row for row in payload["conversion_funnel"]}
    assert set(funnel) == {"visitors", "viewed", "cart", "ordered", "completed"}
    assert funnel["visitors"]["count"] >= 1
    assert funnel["viewed"]["count"] == 1
    assert funnel["completed"]["count"] == 1
    assert funnel["completed"]["percent"] == 100
    assert payload["conversion_clients_total"] == StoreCustomer.objects.filter(
        store_id=store.id, created_at__lt=today_until
    ).count()
    assert payload["conversion_pct"] != "0%"