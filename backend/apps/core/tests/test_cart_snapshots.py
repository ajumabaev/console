"""Public cart hybrid snapshot serialization."""

from __future__ import annotations

from decimal import Decimal

import pytest

from apps.core.models import MediaAsset, Product, Store
from apps.core.public_storefront_services import (
    _build_cart_line_snapshot,
    _serialize_cart_from_state,
)
from apps.core.services import register_user


def _store_with_product() -> tuple[Store, Product]:
    _user, store, *_ = register_user(
        first_name="Cart",
        last_name="Test",
        phone="+998901119900",
        password="testpass123",
        store_name="Cart Snap Shop",
        phone_verified=True,
    )
    cover = MediaAsset.objects.create(
        store=store,
        external_url="https://cdn.example.test/cover.jpg",
        title="Cover",
    )
    product = Product.objects.create(
        store=store,
        name="Hybrid Tee",
        sku="HT-1",
        price=Decimal("100000.00"),
        stock=5,
        status=Product.Status.ACTIVE,
        cover=cover,
    )
    return store, product


@pytest.mark.django_db
def test_cart_serializes_live_when_sellable():
    store, product = _store_with_product()
    snap = _build_cart_line_snapshot(product)
    state = {
        "currency": "UZS",
        "items": [{"id": 1, "product_id": product.id, "quantity": 1, "snapshot": snap}],
        "next_item_id": 2,
    }
    payload, dirty = _serialize_cart_from_state(store, state)
    line = payload["items"][0]
    assert line["product_linkable"] is True
    assert line["unavailable"] is False
    assert line["name"] == "Hybrid Tee"
    assert line["snapshot"] is not None
    assert line["snapshot"]["name"] == "Hybrid Tee"
    # Snapshot was just captured from the same product — nothing to re-persist.
    assert dirty is False


@pytest.mark.django_db
def test_cart_marks_dirty_when_live_product_changed():
    store, product = _store_with_product()
    snap = _build_cart_line_snapshot(product)
    product.price = Decimal("120000.00")
    product.save(update_fields=["price"])
    state = {
        "currency": "UZS",
        "items": [{"id": 1, "product_id": product.id, "quantity": 1, "snapshot": snap}],
        "next_item_id": 2,
    }
    payload, dirty = _serialize_cart_from_state(store, state)
    assert dirty is True
    assert state["items"][0]["snapshot"]["unit_price"] == payload["items"][0]["unit_price"]


@pytest.mark.django_db
def test_cart_frozen_when_product_gone():
    store, product = _store_with_product()
    snap = _build_cart_line_snapshot(product)
    product_id = product.id  # Django clears `.id` after delete()
    product.delete()
    state = {
        "currency": "UZS",
        "items": [{"id": 1, "product_id": product_id, "quantity": 2, "snapshot": snap}],
        "next_item_id": 2,
    }
    payload, _dirty = _serialize_cart_from_state(store, state)
    line = payload["items"][0]
    assert line["product_linkable"] is False
    assert line["unavailable"] is True
    assert line["name"] == snap["name"]
    assert line["snapshot"]["sku"] == snap["sku"]


@pytest.mark.django_db
def test_cart_resumes_live_after_product_restored():
    store, product = _store_with_product()
    old_snap = _build_cart_line_snapshot(product)
    product.name = "Renamed Tee"
    product.save(update_fields=["name"])
    state = {
        "currency": "UZS",
        "items": [{"id": 1, "product_id": product.id, "quantity": 1, "snapshot": old_snap}],
        "next_item_id": 2,
    }
    payload, _dirty = _serialize_cart_from_state(store, state)
    line = payload["items"][0]
    assert line["product_linkable"] is True
    assert line["name"] == "Renamed Tee"
    assert line["snapshot"]["name"] == "Renamed Tee"