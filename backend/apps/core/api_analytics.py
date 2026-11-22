"""Phase5 analytics API."""

from __future__ import annotations

from ninja import Router

from . import analytics_services
from .api_helpers import require_store_user, resolve_reporting_timezone

router = Router(tags=["analytics"])


@router.get("/analytics/overview")
def analytics_overview(request, period: str | None = None, timezone: str | None = None):
    user, store, _membership = require_store_user(request)
    tz = resolve_reporting_timezone(request, query_timezone=timezone, user=user)
    return analytics_services.analytics_overview(store, period=period, reporting_tz=tz)


@router.get("/analytics/sales")
def analytics_sales(
    request,
    period: str | None = None,
    granularity: str | None = None,
    timezone: str | None = None,
):
    user, store, _membership = require_store_user(request)
    tz = resolve_reporting_timezone(request, query_timezone=timezone, user=user)
    return analytics_services.analytics_sales(
        store,
        period=period,
        granularity=granularity,
        reporting_tz=tz,
    )


@router.get("/analytics/products")
def analytics_products(
    request,
    period: str | None = None,
    table: str | None = None,
    timezone: str | None = None,
):
    user, store, _membership = require_store_user(request)
    tz = resolve_reporting_timezone(request, query_timezone=timezone, user=user)
    return analytics_services.analytics_products(
        store,
        period=period,
        table=table,
        reporting_tz=tz,
    )


@router.get("/analytics/customers")
def analytics_customers(
    request,
    period: str | None = None,
    series: str | None = None,
    timezone: str | None = None,
):
    user, store, _membership = require_store_user(request)
    tz = resolve_reporting_timezone(request, query_timezone=timezone, user=user)
    return analytics_services.analytics_customers(
        store,
        period=period,
        series=series,
        reporting_tz=tz,
    )