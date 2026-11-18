"""Phase5 analytics API."""

from __future__ import annotations

from ninja import Router

from . import analytics_services
from .api_helpers import require_store_user

router = Router(tags=["analytics"])


@router.get("/analytics/overview")
def analytics_overview(request, period: str | None = None):
    _user, store, _membership = require_store_user(request)
    return analytics_services.analytics_overview(store, period=period)


@router.get("/analytics/sales")
def analytics_sales(request, period: str | None = None, granularity: str | None = None):
    _user, store, _membership = require_store_user(request)
    return analytics_services.analytics_sales(store, period=period, granularity=granularity)


@router.get("/analytics/products")
def analytics_products(request, period: str | None = None, table: str | None = None):
    _user, store, _membership = require_store_user(request)
    return analytics_services.analytics_products(store, period=period, table=table)


@router.get("/analytics/customers")
def analytics_customers(request, period: str | None = None, series: str | None = None):
    _user, store, _membership = require_store_user(request)
    return analytics_services.analytics_customers(store, period=period, series=series)
