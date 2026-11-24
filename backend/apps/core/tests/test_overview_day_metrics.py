from decimal import Decimal
from zoneinfo import ZoneInfo

import pytest

from apps.core.models import Order, Store, StoreCustomer
from apps.core.orders_services import get_overview
from apps.core.period import reporting_day_comparison_bounds


@pytest.mark.django_db
def test_overview_metrics_use_today_vs_yesterday():
    tz = ZoneInfo("Asia/Tashkent")
    today_since, _, y_since, _ = reporting_day_comparison_bounds(tz)

    store = Store.objects.create(name="Day KPI", slug="day-kpi", status=Store.Status.ACTIVE)
    customer = StoreCustomer.objects.create(
        store=store,
        telegram_id=42,
        username="u",
        display_name="U",
    )
    today_order = Order.objects.create(
        store=store,
        customer=customer,
        number="1001",
        status=Order.Status.COMPLETED,
        total=Decimal("1000"),
        customer_display_name="U",
    )
    yesterday_order = Order.objects.create(
        store=store,
        customer=customer,
        number="1002",
        status=Order.Status.COMPLETED,
        total=Decimal("500"),
        customer_display_name="U",
    )
    # `auto_now_add` ignores `created_at` on insert — set reporting windows explicitly.
    Order.objects.filter(pk=today_order.pk).update(created_at=today_since)
    Order.objects.filter(pk=yesterday_order.pk).update(created_at=y_since)

    in_progress = Order.objects.create(
        store=store,
        customer=customer,
        number="1003",
        status=Order.Status.NEW,
        total=Decimal("200"),
        customer_display_name="U",
    )
    Order.objects.filter(pk=in_progress.pk).update(created_at=today_since)

    payload = get_overview(store, period="7d", reporting_tz=tz)
    assert payload["metrics"]["orders_count"] == 1
    assert payload["metrics"]["revenue"] == "1000"
    assert payload["metrics"]["orders_delta_pct"] == "0%"