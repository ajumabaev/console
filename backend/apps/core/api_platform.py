"""Platform admin API (/api/platform/*)."""

from __future__ import annotations

from ninja import Router

from . import platform_services
from .api_helpers import require_platform_admin

router = Router(tags=["platform"])


@router.get("/platform/overview")
def platform_overview(request, period: str | None = None, store_id: int | None = None):
    require_platform_admin(request)
    return platform_services.platform_overview(store_id=store_id, period=period)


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
    customer_id: int | None = None,
    store_id: int | None = None,
    page: int = 1,
    page_size: int = 20,
):
    require_platform_admin(request)
    return platform_services.platform_list_orders(
        store_id=store_id,
        q=q,
        status=status,
        period=period,
        customer_id=customer_id,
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