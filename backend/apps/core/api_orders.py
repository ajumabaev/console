"""Phase3 orders / customers / overview API."""

from __future__ import annotations

from ninja import Router, Schema

from . import customer_tracking_services, orders_services
from .api_helpers import require_store_user

router = Router(tags=["orders"])


class OrderStatusPatchIn(Schema):
    status: str
    comment: str | None = None


class CustomerPatchIn(Schema):
    first_name: str | None = None
    last_name: str | None = None
    username: str | None = None
    is_frozen: bool | None = None
    is_blocked: bool | None = None


@router.get("/orders")
def orders_list(
    request,
    q: str | None = None,
    status: str | None = None,
    period: str | None = None,
    customer_id: int | None = None,
    page: int = 1,
    page_size: int = 20,
):
    _user, store, _membership = require_store_user(request, require_active_plan=True)
    return orders_services.list_orders(
        store,
        q=q,
        status=status,
        period=period,
        customer_id=customer_id,
        page=page,
        page_size=page_size,
    )


@router.get("/orders/{order_id}")
def orders_detail(request, order_id: int):
    _user, store, _membership = require_store_user(request, require_active_plan=True)
    return orders_services.get_order(store, order_id)


@router.get("/orders/{order_id}/payment/receipt")
def orders_payment_receipt(request, order_id: int):
    _user, store, _membership = require_store_user(request, require_active_plan=True)
    return orders_services.get_order_payment_receipt(store, order_id)


@router.patch("/orders/{order_id}")
def orders_patch(request, order_id: int, body: OrderStatusPatchIn):
    user, store, _membership = require_store_user(request, require_active_plan=True)
    return orders_services.update_order_status(
        store,
        order_id,
        status=body.status,
        actor=user,
        comment=(body.comment or "").strip(),
    )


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


@router.get("/customers/{customer_id}/sessions")
def customers_sessions(
    request,
    customer_id: int,
    period: str | None = None,
    page: int = 1,
    page_size: int = 20,
):
    _user, store, _membership = require_store_user(request, require_active_plan=True)
    return customer_tracking_services.list_customer_sessions(
        store,
        customer_id,
        period=period,
        page=page,
        page_size=page_size,
    )


@router.get("/customers/{customer_id}/activity")
def customers_activity(
    request,
    customer_id: int,
    kind: str | None = None,
    period: str | None = None,
    page: int = 1,
    page_size: int = 50,
):
    _user, store, _membership = require_store_user(request, require_active_plan=True)
    return orders_services.list_customer_activity(
        store,
        customer_id,
        kind=kind,
        period=period,
        page=page,
        page_size=page_size,
    )


@router.patch("/customers/{customer_id}")
def customers_patch(request, customer_id: int, body: CustomerPatchIn):
    _user, store, _membership = require_store_user(request, require_active_plan=True)
    data = body.model_dump(exclude_unset=True)
    return orders_services.update_customer(store, customer_id, data)


@router.get("/overview")
def overview(request, period: str | None = None):
    _user, store, _membership = require_store_user(request, require_active_plan=False)
    return orders_services.get_overview(store, period=period)
