import pytest

from apps.core.models import Store, StoreCustomer
from apps.core.store_notify_services import (
    sync_store_notify_username_from_customer,
    update_store_notify_telegram,
    verify_store_notify_telegram,
)


@pytest.mark.django_db
def test_notify_binds_telegram_id(django_user_model):
    store = Store.objects.create(name="T", slug="t-notify")
    customer = StoreCustomer.objects.create(
        store=store,
        telegram_id=424242,
        username="merchant_one",
        first_name="M",
        display_name="M",
    )
    user = django_user_model.objects.create_user(
        phone="+998900000099",
        password="unused-test-password",
    )

    result = update_store_notify_telegram(
        store,
        notify_telegram="merchant_one",
        user_id=user.id,
    )
    store.refresh_from_db()
    assert result["notify_telegram_id"] == 424242
    assert store.notify_telegram_id == 424242
    assert store.notify_telegram == "merchant_one"

    verify = verify_store_notify_telegram(store, notify_telegram="merchant_one")
    assert verify["notify_telegram_id"] == 424242


@pytest.mark.django_db
def test_notify_username_sync_on_customer_update():
    store = Store.objects.create(
        name="T",
        slug="t-notify-2",
        notify_telegram="old_name",
        notify_telegram_id=777,
    )
    customer = StoreCustomer.objects.create(
        store=store,
        telegram_id=777,
        username="old_name",
        first_name="M",
        display_name="M",
    )
    customer.username = "new_name"
    customer.save(update_fields=["username"])
    sync_store_notify_username_from_customer(store, customer)
    store.refresh_from_db()
    assert store.notify_telegram == "new_name"


@pytest.mark.django_db
def test_notify_clear_disconnects(django_user_model):
    store = Store.objects.create(
        name="T",
        slug="t-notify-clear",
        notify_telegram="merchant_one",
        notify_telegram_id=424242,
    )
    user = django_user_model.objects.create_user(
        phone="+998900000100",
        password="unused-test-password",
    )
    result = update_store_notify_telegram(
        store,
        notify_telegram="",
        user_id=user.id,
    )
    store.refresh_from_db()
    assert result["notify_telegram"] == ""
    assert result["notify_telegram_id"] is None
    assert store.notify_telegram_id is None
    assert store.notify_telegram == ""