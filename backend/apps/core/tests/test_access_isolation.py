"""Tenant vs platform admin access isolation."""

from __future__ import annotations

from decimal import Decimal

import pytest
from django.test import Client

from apps.core.jwt_auth import ACCESS_COOKIE
from apps.core.models import Order, Store, StoreCustomer, User
from apps.core.services import issue_tokens, register_user


def _auth_client(user: User, *, store_id: int | None = None) -> Client:
    client = Client()
    access, _refresh = issue_tokens(user=user, store_id=store_id)
    client.cookies[ACCESS_COOKIE] = access
    return client


def _make_owner(phone: str, store_name: str) -> tuple[User, Store]:
    user, store, *_rest = register_user(
        first_name="Test",
        last_name="Owner",
        phone=phone,
        password="testpass123",
        store_name=store_name,
        phone_verified=True,
    )
    return user, store


@pytest.mark.django_db
def test_register_user_never_platform_admin():
    user, _store, _m, *_ = register_user(
        first_name="A",
        last_name="B",
        phone="+998901112233",
        password="testpass123",
        store_name="Shop A",
    )
    user.refresh_from_db()
    assert user.is_platform_admin is False


@pytest.mark.django_db
def test_merchant_cannot_access_platform_overview():
    user, store = _make_owner("+998901112201", "Iso Store A")
    client = _auth_client(user, store_id=store.id)
    resp = client.get("/api/platform/overview")
    assert resp.status_code == 403
    body = resp.json()
    assert body.get("code") == "FORBIDDEN"


@pytest.mark.django_db
def test_merchant_cannot_select_foreign_store():
    user_a, store_a = _make_owner("+998901112202", "Iso Store A2")
    _user_b, store_b = _make_owner("+998901112203", "Iso Store B2")
    client = _auth_client(user_a, store_id=store_a.id)
    resp = client.post(
        "/api/stores/select",
        data={"store_id": store_b.id},
        content_type="application/json",
    )
    assert resp.status_code == 403
    assert resp.json().get("code") == "STORE_FORBIDDEN"


@pytest.mark.django_db
def test_merchant_cannot_read_foreign_order():
    user_a, store_a = _make_owner("+998901112204", "Iso Store A3")
    _user_b, store_b = _make_owner("+998901112205", "Iso Store B3")
    customer_b = StoreCustomer.objects.create(
        store=store_b,
        display_name="Cust B",
    )
    order_b = Order.objects.create(
        store=store_b,
        customer=customer_b,
        number="B-1",
        status=Order.Status.NEW,
        total=Decimal("1000"),
    )
    client = _auth_client(user_a, store_id=store_a.id)
    resp = client.get(f"/api/orders/{order_b.id}")
    assert resp.status_code in (403, 404)


@pytest.mark.django_db
def test_platform_admin_can_access_platform_orders():
    admin = User.objects.create_superuser(
        phone="+998901112206",
        password="adminpass123",
        first_name="Platform",
        last_name="Admin",
    )
    client = _auth_client(admin)
    resp = client.get("/api/platform/orders")
    assert resp.status_code == 200


@pytest.mark.django_db
def test_non_admin_loses_platform_after_flag_cleared():
    admin = User.objects.create_superuser(
        phone="+998901112207",
        password="adminpass123",
        first_name="Platform",
        last_name="Admin",
    )
    client = _auth_client(admin)
    assert client.get("/api/platform/overview").status_code == 200
    admin.is_platform_admin = False
    admin.save(update_fields=["is_platform_admin"])
    client = _auth_client(admin)
    assert client.get("/api/platform/overview").status_code == 403