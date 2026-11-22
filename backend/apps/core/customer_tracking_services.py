"""Customer presence, browser sessions, and public activity ingest."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from typing import Any

from django.db import transaction

from .exceptions import ClientError
from .models import Category, CustomerActivity, CustomerSession, Product, Store, StoreCustomer
from .pagination import list_envelope, paginate_queryset
from zoneinfo import ZoneInfo

from .period import iso_dt, period_filter_bounds, utc_now
from .redis_client import get_redis

logger = logging.getLogger(__name__)

ONLINE_WINDOW = timedelta(minutes=5)
CUSTOMER_LAST_SEEN_DEBOUNCE_SEC = 5 * 60
ACTIVITY_COALESCE_TTL_SEC = 120

_PING_KIND = "__ping__"
_END_KIND = "__end__"

_EVENT_TYPE_MAP: dict[str, str] = {
    "product_view": CustomerActivity.Kind.PRODUCT_VIEWED,
    "product_viewed": CustomerActivity.Kind.PRODUCT_VIEWED,
    "add_to_cart": CustomerActivity.Kind.CART_ADDED,
    "cart_added": CustomerActivity.Kind.CART_ADDED,
    "category_view": CustomerActivity.Kind.CATEGORY_VIEWED,
    "session_start": CustomerActivity.Kind.LOGIN,
    "login": CustomerActivity.Kind.LOGIN,
    "session_ping": _PING_KIND,
    "session_end": _END_KIND,
}


def parse_user_agent(ua: str) -> tuple[str, str]:
    """Return (device_label=OS only, device_type) using a simple UA heuristic."""
    raw = (ua or "").strip()
    if not raw:
        return "", CustomerSession.DeviceType.UNKNOWN

    lower = raw.lower()
    if "ipad" in lower or ("tablet" in lower and "mobile" not in lower):
        device_type = CustomerSession.DeviceType.TABLET
    elif any(token in lower for token in ("mobile", "android", "iphone", "ipod")):
        device_type = CustomerSession.DeviceType.MOBILE
    elif any(token in lower for token in ("windows", "macintosh", "mac os", "linux", "x11")):
        device_type = CustomerSession.DeviceType.DESKTOP
    else:
        device_type = CustomerSession.DeviceType.UNKNOWN

    os_label = ""
    if "windows" in lower:
        os_label = "Windows"
    elif "android" in lower:
        os_label = "Android"
    elif "iphone" in lower or "ipod" in lower or "ipad" in lower or "ios" in lower:
        os_label = "iOS"
    elif "mac os" in lower or "macintosh" in lower:
        os_label = "macOS"
    elif "linux" in lower:
        os_label = "Linux"

    return os_label[:128], device_type


def _session_login_detail(session: CustomerSession) -> str:
    parts = [p for p in (session.device_label or "", session.location or "") if p]
    return " · ".join(parts)[:256]


def _customer_last_seen_key(customer_id: int) -> str:
    return f"storebox:customer:last_seen:{customer_id}"


def touch_customer_seen(customer: StoreCustomer) -> bool:
    """Update StoreCustomer.last_seen_at at most once per debounce window."""
    key = _customer_last_seen_key(customer.id)
    try:
        if get_redis().get(key):
            return False
    except Exception:
        logger.warning("customer_last_seen_cache_get_failed customer_id=%s", customer.id, exc_info=True)

    now = utc_now()
    StoreCustomer.objects.filter(pk=customer.pk).update(last_seen_at=now)
    customer.last_seen_at = now
    try:
        get_redis().setex(key, CUSTOMER_LAST_SEEN_DEBOUNCE_SEC, "1")
    except Exception:
        logger.warning("customer_last_seen_cache_set_failed customer_id=%s", customer.id, exc_info=True)
    return True


def customer_presence(customer: StoreCustomer) -> dict[str, Any]:
    now = utc_now()
    online = False
    if customer.last_seen_at is not None:
        seen = customer.last_seen_at
        if seen.tzinfo is None:
            seen = seen.replace(tzinfo=timezone.utc)
        online = (now - seen) <= ONLINE_WINDOW
    return {"online": online, "last_seen_at": iso_dt(customer.last_seen_at)}


def customer_last_session_summary(*, store_id: int, customer_id: int) -> dict[str, Any] | None:
    session = (
        CustomerSession.objects.filter(store_id=store_id, customer_id=customer_id)
        .order_by("-last_active_at", "-id")
        .only("device_label", "location", "started_at")
        .first()
    )
    if session is None:
        return None
    return {
        "device_label": session.device_label or "",
        "location": session.location or "",
        "started_at": iso_dt(session.started_at),
    }


def _normalize_client_session_id(client_session_id: str) -> str:
    cleaned = (client_session_id or "").strip()
    if not cleaned or len(cleaned) > 64:
        raise ClientError("VALIDATION_ERROR", "Invalid client_session_id", 422)
    return cleaned


def _request_meta_fields(request_meta: dict[str, Any]) -> tuple[str, str, str, str]:
    ua = str(request_meta.get("user_agent") or request_meta.get("ua") or "")[:512]
    ip = str(request_meta.get("ip_address") or request_meta.get("ip") or "")[:64]
    location = str(request_meta.get("location") or "")[:128]
    device_label, device_type = parse_user_agent(ua)
    return ip, location, device_label, device_type


@transaction.atomic
def open_or_ping_session(
    store: Store,
    customer: StoreCustomer,
    *,
    client_session_id: str,
    request_meta: dict[str, Any],
) -> CustomerSession:
    sid = _normalize_client_session_id(client_session_id)
    now = utc_now()
    ip, location, device_label, device_type = _request_meta_fields(request_meta)

    session = (
        CustomerSession.objects.select_for_update()
        .filter(
            store_id=store.id,
            customer_id=customer.id,
            client_session_id=sid,
        )
        .first()
    )
    if session is None:
        session = CustomerSession(
            store=store,
            customer=customer,
            client_session_id=sid,
            device_label=device_label,
            device_type=device_type,
            ip_address=ip,
            location=location,
            started_at=now,
            last_active_at=now,
        )
        session.save()
    else:
        session.last_active_at = now
        session.device_label = device_label or session.device_label
        session.device_type = device_type or session.device_type
        if ip:
            session.ip_address = ip
        if location:
            session.location = location
        if session.ended_at is not None:
            session.ended_at = None
        session.save(
            update_fields=[
                "last_active_at",
                "device_label",
                "device_type",
                "ip_address",
                "location",
                "ended_at",
            ]
        )

    touch_customer_seen(customer)
    return session


@transaction.atomic
def end_session(
    store: Store,
    customer: StoreCustomer,
    *,
    client_session_id: str,
    at: datetime | None = None,
) -> bool:
    sid = _normalize_client_session_id(client_session_id)
    when = at or utc_now()
    updated = (
        CustomerSession.objects.filter(
            store_id=store.id,
            customer_id=customer.id,
            client_session_id=sid,
            ended_at__isnull=True,
        ).update(ended_at=when)
    )
    return updated > 0


def serialize_session(session: CustomerSession) -> dict[str, Any]:
    return {
        "id": session.id,
        "client_session_id": session.client_session_id,
        "device_label": session.device_label or "",
        "device_type": session.device_type or "",
        "ip_address": session.ip_address or "",
        "location": session.location or "",
        "started_at": iso_dt(session.started_at),
        "last_active_at": iso_dt(session.last_active_at),
        "ended_at": iso_dt(session.ended_at),
        "active": session.ended_at is None,
    }


def list_customer_sessions(
    store: Store,
    customer_id: int,
    *,
    period: str | None = None,
    reporting_tz: ZoneInfo,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    customer = StoreCustomer.objects.filter(store_id=store.id, pk=customer_id).first()
    if customer is None:
        raise ClientError("CUSTOMER_NOT_FOUND", "Customer not found", 404)

    qs = CustomerSession.objects.filter(store_id=store.id, customer_id=customer.id)
    _period_key, since, until = period_filter_bounds(
        period, tz=reporting_tz, allow_all=True, default="all"
    )
    if since is not None:
        qs = qs.filter(started_at__gte=since)
    if until is not None:
        qs = qs.filter(started_at__lt=until)
    qs = qs.order_by("-last_active_at", "-id")
    items_raw, total, page, page_size = paginate_queryset(qs, page=page, page_size=page_size)
    items = [serialize_session(row) for row in items_raw]
    return list_envelope(items, total=total, page=page, page_size=page_size)


def _activity_coalesce_key(store_id: int, customer_id: int, kind: str, subject: str) -> str:
    subj = (subject or "—")[:64]
    return f"storebox:cust-act:{store_id}:{customer_id}:{kind}:{subj}"


def _should_record_coalesced(store_id: int, customer_id: int, kind: str, subject: str) -> bool:
    key = _activity_coalesce_key(store_id, customer_id, kind, subject)
    try:
        return bool(get_redis().set(key, "1", nx=True, ex=ACTIVITY_COALESCE_TTL_SEC))
    except Exception:
        logger.warning(
            "customer_activity_coalesce_failed store_id=%s customer_id=%s",
            store_id,
            customer_id,
            exc_info=True,
        )
        return True


def _parse_event_at(raw: str | None) -> datetime | None:
    if not raw:
        return None
    text = raw.strip()
    if not text:
        return None
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(text)
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _resolve_products_by_keys(store_id: int, keys: set[str]) -> dict[str, Product]:
    if not keys:
        return {}
    by_key: dict[str, Product] = {}
    digit_ids: list[int] = []
    skus: list[str] = []
    for key in keys:
        if key.isdigit():
            digit_ids.append(int(key))
        else:
            skus.append(key)

    qs = Product.objects.filter(store_id=store_id).select_related("category")
    if digit_ids:
        for product in qs.filter(pk__in=digit_ids):
            by_key[str(product.id)] = product
    if skus:
        for product in qs.filter(sku__in=skus):
            by_key[product.sku] = product
            by_key[str(product.id)] = product
    return by_key


def _resolve_categories_by_slugs(store_id: int, slugs: set[str]) -> dict[str, Category]:
    if not slugs:
        return {}
    rows = Category.objects.filter(store_id=store_id, slug__in=slugs)
    return {row.slug: row for row in rows}


def resolve_customer_for_activity(store: Store, *, telegram_init_data: str | None) -> StoreCustomer | None:
    from .customer_telegram import sync_customer_from_telegram
    from .public_storefront_services import _soft_telegram_user

    tg_user = _soft_telegram_user(store, telegram_init_data)
    if tg_user is None:
        return None
    return sync_customer_from_telegram(store, tg_user)


def ingest_public_activity_events(
    store: Store,
    *,
    client_session_id: str,
    events: list[dict[str, Any]],
    customer: StoreCustomer | None,
    ip: str,
    ua: str,
    location: str = "",
) -> dict[str, Any]:
    if customer is None:
        return {"accepted": 0, "ok": True}

    from .store_customer_access import enforce_customer_access

    enforce_customer_access(customer, mode="mutate")

    if not events:
        open_or_ping_session(
            store,
            customer,
            client_session_id=client_session_id,
            request_meta={"ip_address": ip, "user_agent": ua, "location": location},
        )
        return {"accepted": 0, "ok": True}

    product_keys: set[str] = set()
    category_slugs: set[str] = set()
    for row in events:
        pslug = row.get("product_slug")
        if pslug:
            product_keys.add(str(pslug).strip())
        cslug = row.get("category_slug")
        if cslug:
            category_slugs.add(str(cslug).strip())

    products_by_key = _resolve_products_by_keys(store.id, product_keys)
    categories_by_slug = _resolve_categories_by_slugs(store.id, category_slugs)

    request_meta = {"ip_address": ip, "user_agent": ua, "location": location}
    accepted = 0

    for row in events:
        raw_type = str(row.get("type") or "").strip().lower()
        mapped = _EVENT_TYPE_MAP.get(raw_type)
        if mapped is None:
            continue

        event_at = _parse_event_at(row.get("at"))

        if mapped == _PING_KIND:
            open_or_ping_session(
                store,
                customer,
                client_session_id=client_session_id,
                request_meta=request_meta,
            )
            continue

        if mapped == _END_KIND:
            open_or_ping_session(
                store,
                customer,
                client_session_id=client_session_id,
                request_meta=request_meta,
            )
            end_session(store, customer, client_session_id=client_session_id, at=event_at)
            continue

        session = open_or_ping_session(
            store,
            customer,
            client_session_id=client_session_id,
            request_meta=request_meta,
        )

        detail = ""
        subject = raw_type
        if mapped == CustomerActivity.Kind.PRODUCT_VIEWED:
            key = str(row.get("product_slug") or "").strip()
            product = products_by_key.get(key)
            name = product.name if product is not None else (key or "Product")
            detail = name[:256]
            subject = name
        elif mapped == CustomerActivity.Kind.CATEGORY_VIEWED:
            slug = str(row.get("category_slug") or "").strip()
            category = categories_by_slug.get(slug)
            name = category.name if category is not None else (slug or "Category")
            detail = name[:256]
            subject = name
        elif mapped == CustomerActivity.Kind.CART_ADDED:
            key = str(row.get("product_slug") or "").strip()
            product = products_by_key.get(key)
            name = product.name if product is not None else (key or "Product")
            try:
                qty = int(row.get("quantity") or 1)
            except (TypeError, ValueError):
                qty = 1
            if qty < 1:
                qty = 1
            detail = f"{name} x {qty}"[:256]
            subject = f"{name}:{qty}"
        elif mapped == CustomerActivity.Kind.LOGIN:
            detail = _session_login_detail(session)
            subject = "login"

        if not _should_record_coalesced(store.id, customer.id, mapped, subject):
            continue

        from .orders_services import record_customer_activity

        record_customer_activity(
            store,
            customer,
            kind=mapped,
            detail=detail,
            at=event_at,
        )
        accepted += 1

    return {"accepted": accepted, "ok": True}