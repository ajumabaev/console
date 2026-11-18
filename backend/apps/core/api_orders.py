"""Phase3 orders / customers / overview API."""

from __future__ import annotations

from ninja import Router, Schema

from . import orders_services
from .api_helpers import require_store_user

router = Router(tags=["orders"])


class OrderStatusPatchIn(Schema):
    status: str


@router.get("/orders")
def orders_list(
    request,
    q: str | None = None,
    status: str | None = None,
    period: str | None = None,
    page: int = 1,
    page_size: int = 20,
):
    _user, store, _membership = require_store_user(request, require_active_plan=True)
    return orders_services.list_orders(
        store,
        q=q,
        status=status,
        period=period,
        page=page,
        page_size=page_size,
    )


@router.get("/orders/{order_id}")
def orders_detail(request, order_id: int):
    _user, store, _membership = require_store_user(request, require_active_plan=True)
    return orders_services.get_order(store, order_id)


@router.patch("/orders/{order_id}")
def orders_patch(request, order_id: int, body: OrderStatusPatchIn):
    _user, store, _membership = require_store_user(request, require_active_plan=True)
    return orders_services.update_order_status(store, order_id, status=body.status)


@router.get("/customers")
def customers_list(
    request,
    q: str | None = None,
    status: str | None = None,
    period: str | None = None,
    page: int = 1,
    page_size: int = 20,
):
    _user, store, _membership = require_store_user(request, require_active_plan=True)
    return orders_services.list_customers(
        store,
        q=q,
        status=status,
        period=period,
        page=page,
        page_size=page_size,
    )


@router.get("/customers/{customer_id}")
def customers_detail(request, customer_id: int):
    _user, store, _membership = require_store_user(request, require_active_plan=True)
    return orders_services.get_customer(store, customer_id)


@router.get("/overview")
def overview(request, period: str | None = None):
    _user, store, _membership = require_store_user(request, require_active_plan=False)
    return orders_services.get_overview(store, period=period)
