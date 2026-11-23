"""Platform admin API (/api/platform/*)."""

from __future__ import annotations

from ninja import Router

from . import platform_analytics_services, platform_services
from .api_helpers import require_platform_admin, resolve_reporting_timezone

router = Router(tags=["platform"])


@router.get("/platform/overview")
def platform_overview(
    request,
    period: str | None = None,
    store_id: int | None = None,
    timezone: str | None = None,
):
    user = require_platform_admin(request)
    tz = resolve_reporting_timezone(request, query_timezone=timezone, user=user)
    return platform_services.platform_overview(
        store_id=store_id, period=period, reporting_tz=tz
    )


@router.get("/platform/stores")
def platform_stores_list(request):
    user = require_platform_admin(request)
    return platform_services.platform_stores(user=user)


@router.get("/platform/bots")
def platform_bots_list(request, store_id: int | None = None, page: int = 1, page_size: int = 20):
    require_platform_admin(request)
    return platform_services.platform_list_bots(
        store_id=store_id, page=page, page_size=page_size
    )


@router.get("/platform/orders")
def platform_orders_list(
    request,
    q: str | None = None,
    status: str | None = None,
    period: str | None = None,
    timezone: str | None = None,
    customer_id: int | None = None,
    store_id: int | None = None,
    page: int = 1,
    page_size: int = 20,
):
    user = require_platform_admin(request)
    tz = resolve_reporting_timezone(request, query_timezone=timezone, user=user)
    return platform_services.platform_list_orders(
        store_id=store_id,
        q=q,
        status=status,
        period=period,
        customer_id=customer_id,
        reporting_tz=tz,
        page=page,
        page_size=page_size,
    )


@router.get("/platform/products")
def platform_products_list(
    request,
    q: str | None = None,
    tab: str | None = None,
    category_id: int | None = None,
    sort: str | None = None,
    store_id: int | None = None,
    page: int = 1,
    page_size: int = 20,
):
    require_platform_admin(request)
    return platform_services.platform_list_products(
        store_id=store_id,
        q=q,
        tab=tab,
        category_id=category_id,
        sort=sort,
        page=page,
        page_size=page_size,
    )


@router.get("/platform/customers")
def platform_customers_list(
    request,
    q: str | None = None,
    store_id: int | None = None,
    page: int = 1,
    page_size: int = 20,
):
    require_platform_admin(request)
    return platform_services.platform_list_customers(
        store_id=store_id, q=q, page=page, page_size=page_size
    )


@router.get("/platform/categories")
def platform_categories_list(
    request,
    q: str | None = None,
    store_id: int | None = None,
    page: int = 1,
    page_size: int = 20,
):
    require_platform_admin(request)
    return platform_services.platform_list_categories(
        store_id=store_id, q=q, page=page, page_size=page_size
    )


@router.get("/platform/analytics/overview")
def platform_analytics_overview(
    request,
    period: str | None = None,
    store_id: int | None = None,
    timezone: str | None = None,
):
    user = require_platform_admin(request)
    tz = resolve_reporting_timezone(request, query_timezone=timezone, user=user)
    return platform_analytics_services.platform_analytics_overview(
        store_id=store_id, period=period, reporting_tz=tz
    )


@router.get("/platform/analytics/sales")
def platform_analytics_sales(
    request,
    period: str | None = None,
    granularity: str | None = None,
    store_id: int | None = None,
    timezone: str | None = None,
):
    user = require_platform_admin(request)
    tz = resolve_reporting_timezone(request, query_timezone=timezone, user=user)
    return platform_analytics_services.platform_analytics_sales(
        store_id=store_id,
        period=period,
        granularity=granularity,
        reporting_tz=tz,
    )


@router.get("/platform/analytics/products")
def platform_analytics_products(
    request,
    period: str | None = None,
    table: str | None = None,
    store_id: int | None = None,
    timezone: str | None = None,
):
    user = require_platform_admin(request)
    tz = resolve_reporting_timezone(request, query_timezone=timezone, user=user)
    return platform_analytics_services.platform_analytics_products(
        store_id=store_id, period=period, table=table, reporting_tz=tz
    )


@router.get("/platform/analytics/customers")
def platform_analytics_customers(
    request,
    period: str | None = None,
    series: str | None = None,
    store_id: int | None = None,
    timezone: str | None = None,
):
    user = require_platform_admin(request)
    tz = resolve_reporting_timezone(request, query_timezone=timezone, user=user)
    return platform_analytics_services.platform_analytics_customers(
        store_id=store_id, period=period, series=series, reporting_tz=tz
    )