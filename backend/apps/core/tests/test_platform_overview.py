import pytest
from django.test import Client

from apps.core.jwt_auth import ACCESS_COOKIE
from apps.core.models import Order, Store, StoreCustomer, User
from apps.core.services import issue_tokens


def _auth_client(user: User) -> Client:
    client = Client()
    access, _refresh = issue_tokens(user=user, store_id=None)
    client.cookies[ACCESS_COOKIE] = access
    return client


@pytest.mark.django_db
def test_platform_overview_timezone_and_recent_orders(django_user_model):
    admin = django_user_model.objects.create_superuser(
        phone="+998901112208",
        password="adminpass123",
        first_name="Platform",
        last_name="Admin",
    )
    admin.is_platform_admin = True
    admin.save(update_fields=["is_platform_admin"])

    store = Store.objects.create(name="S", slug="s-plat-overview", status=Store.Status.ACTIVE)
    customer = StoreCustomer.objects.create(
        store=store,
        telegram_id=111,
        username="buyer",
        first_name="B",
        display_name="Buyer",
    )
    Order.objects.create(
        store=store,
        customer=customer,
        number="1001",
        status=Order.Status.NEW,
        total="1000",
        customer_display_name="Buyer",
        delivery_address_meta={"line1": "Test st", "lat": 41.3, "lng": 69.2},
    )

    client = _auth_client(admin)
    resp = client.get(
        "/api/platform/overview",
        {"period": "7d", "timezone": "Asia/Tashkent"},
    )
    assert resp.status_code == 200, resp.content
    body = resp.json()
    assert body["metrics"]["orders_count"] >= 1
    assert len(body["recent_orders"]) >= 1