"""Platform admin analytics — same payloads as store analytics, scoped by store(s)."""

from __future__ import annotations

from typing import Any

from zoneinfo import ZoneInfo

from . import analytics_services
from .exceptions import ClientError
from .models import Store


def _resolve_store_ids(store_id: int | None) -> list[int]:
    if store_id is not None:
        if not Store.objects.filter(pk=store_id).exists():
            raise ClientError("STORE_NOT_FOUND", "Store not found", 404)
        return [store_id]
    return list(
        Store.objects.filter(status=Store.Status.ACTIVE).values_list("id", flat=True)
    )


def _single_store_or_multi(
    store_ids: list[int],
    *,
    single_fn,
    multi_fn,
    **kwargs: Any,
) -> dict[str, Any]:
    if not store_ids:
        return multi_fn([], **kwargs)
    if len(store_ids) == 1:
        store = Store.objects.get(pk=store_ids[0])
        from .public_refs import normalize_legacy_order_numbers

        normalize_legacy_order_numbers(store)
        return single_fn(store, **kwargs)
    return multi_fn(store_ids, **kwargs)


def platform_analytics_overview(
    *,
    store_id: int | None = None,
    period: str | None = None,
    reporting_tz: ZoneInfo,
) -> dict[str, Any]:
    store_ids = _resolve_store_ids(store_id)
    return _single_store_or_multi(
        store_ids,
        single_fn=analytics_services.analytics_overview,
        multi_fn=analytics_services.analytics_overview_multi,
        period=period,
        reporting_tz=reporting_tz,
    )


def platform_analytics_sales(
    *,
    store_id: int | None = None,
    period: str | None = None,
    granularity: str | None = None,
    reporting_tz: ZoneInfo,
) -> dict[str, Any]:
    store_ids = _resolve_store_ids(store_id)
    return _single_store_or_multi(
        store_ids,
        single_fn=analytics_services.analytics_sales,
        multi_fn=analytics_services.analytics_sales_multi,
        period=period,
        granularity=granularity,
        reporting_tz=reporting_tz,
    )


def platform_analytics_products(
    *,
    store_id: int | None = None,
    period: str | None = None,
    table: str | None = None,
    reporting_tz: ZoneInfo,
) -> dict[str, Any]:
    store_ids = _resolve_store_ids(store_id)
    return _single_store_or_multi(
        store_ids,
        single_fn=analytics_services.analytics_products,
        multi_fn=analytics_services.analytics_products_multi,
        period=period,
        table=table,
        reporting_tz=reporting_tz,
    )


def platform_analytics_customers(
    *,
    store_id: int | None = None,
    period: str | None = None,
    series: str | None = None,
    reporting_tz: ZoneInfo,
) -> dict[str, Any]:
    store_ids = _resolve_store_ids(store_id)
    return _single_store_or_multi(
        store_ids,
        single_fn=analytics_services.analytics_customers,
        multi_fn=analytics_services.analytics_customers_multi,
        period=period,
        series=series,
        reporting_tz=reporting_tz,
    )