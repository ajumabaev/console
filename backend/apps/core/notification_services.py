"""Notifications, prefs, and nav badge services."""

from __future__ import annotations

import re
from typing import Any, Literal

from django.db import transaction
from django.db.models import Q

from .exceptions import ClientError
from .models import (
    Notification,
    Order,
    Store,
    StoreCustomer,
    StoreMembership,
    User,
    UserNotificationPrefs,
)
from .pagination import list_envelope, paginate_queryset
from .period import iso_dt, utc_now

NavSection = Literal["orders", "customers"]
NAV_BADGE_CAP = 99

PREF_FIELDS = ("new_order", "low_stock", "new_customer", "broadcast_done")

_TITLE_INFER_PATTERNS: tuple[tuple[re.Pattern[str], str, str], ...] = (
    (re.compile(r"^New order (.+)$"), "new_order", "number"),
    (re.compile(r"^Low stock:\s*(.+)$"), "low_stock", "product_name"),
    (re.compile(r"^New customer (.+)$"), "new_customer", "customer_name"),
)


def ensure_prefs(user: User) -> UserNotificationPrefs:
    prefs, _ = UserNotificationPrefs.objects.get_or_create(user=user)
    return prefs


def serialize_prefs(prefs: UserNotificationPrefs) -> dict[str, Any]:
    return {
        "new_order": prefs.new_order,
        "low_stock": prefs.low_stock,
        "new_customer": prefs.new_customer,
        "broadcast_done": prefs.broadcast_done,
    }


def patch_prefs(user: User, data: dict[str, Any]) -> dict[str, Any]:
    prefs = ensure_prefs(user)
    update_fields: list[str] = []
    for field in PREF_FIELDS:
        if field in data and data[field] is not None:
            setattr(prefs, field, bool(data[field]))
            update_fields.append(field)
    if update_fields:
        prefs.save(update_fields=[*update_fields, "updated_at"])
    return serialize_prefs(prefs)


def _infer_title_key_params(title: str) -> tuple[str, dict[str, str]]:
    text = (title or "").strip()
    for pattern, key, param_name in _TITLE_INFER_PATTERNS:
        match = pattern.match(text)
        if match:
            return key, {param_name: match.group(1).strip()}
    return "", {}


def serialize_notification(n: Notification) -> dict[str, Any]:
    title_key = (n.title_key or "").strip()
    title_params = dict(n.title_params or {}) if isinstance(n.title_params, dict) else {}
    if not title_key:
        title_key, title_params = _infer_title_key_params(n.title)
    return {
        "id": n.id,
        "kind": n.kind,
        "title": n.title,
        "title_key": title_key,
        "title_params": title_params,
        "href": n.href or "",
        "important": n.important,
        "read_at": iso_dt(n.read_at),
        "created_at": iso_dt(n.created_at),
    }


def _notifications_qs(store: Store, user: User):
    return Notification.objects.filter(store_id=store.id).filter(
        Q(user_id=user.id) | Q(user__isnull=True)
    )


def list_notifications(
    store: Store,
    user: User,
    *,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    qs = _notifications_qs(store, user).order_by("-created_at", "-id")
    items_raw, total, page, page_size = paginate_queryset(qs, page=page, page_size=page_size)
    return list_envelope(
        [serialize_notification(n) for n in items_raw],
        total=total,
        page=page,
        page_size=page_size,
        unread_count=unread_count(store, user),
    )


def unread_count(store: Store, user: User) -> int:
    return _notifications_qs(store, user).filter(read_at__isnull=True).count()


@transaction.atomic
def mark_read(store: Store, user: User, notification_id: int) -> dict[str, Any]:
    n = (
        _notifications_qs(store, user)
        .select_for_update()
        .filter(pk=notification_id)
        .first()
    )
    if n is None:
        raise ClientError("NOTIFICATION_NOT_FOUND", "Notification not found", 404)
    if n.read_at is None:
        n.read_at = utc_now()
        n.save(update_fields=["read_at"])
    return serialize_notification(n)


@transaction.atomic
def mark_all_read(store: Store, user: User) -> dict[str, Any]:
    now = utc_now()
    updated = (
        _notifications_qs(store, user)
        .filter(read_at__isnull=True)
        .update(read_at=now)
    )
    return {"ok": True, "updated": updated}


def create_notification(
    *,
    store: Store,
    kind: str,
    title: str,
    href: str = "",
    important: bool = False,
    user: User | None = None,
    title_key: str = "",
    title_params: dict[str, Any] | None = None,
) -> Notification:
    return Notification.objects.create(
        store=store,
        user=user,
        kind=kind,
        title=title[:255],
        title_key=(title_key or "")[:64],
        title_params=title_params or {},
        href=(href or "")[:255],
        important=important,
    )


def _dashboard_users_with_prefs(store: Store) -> list[tuple[User, UserNotificationPrefs]]:
    memberships = list(
        StoreMembership.objects.filter(
            store_id=store.id,
            is_active=True,
            role__in=[StoreMembership.Role.OWNER, StoreMembership.Role.MANAGER],
        )
        .select_related("user")
        .order_by("id")
    )
    users = [m.user for m in memberships]
    user_ids = [u.id for u in users]
    prefs_by_user = {
        p.user_id: p
        for p in UserNotificationPrefs.objects.filter(user_id__in=user_ids)
    }
    missing = [u for u in users if u.id not in prefs_by_user]
    if missing:
        UserNotificationPrefs.objects.bulk_create(
            [UserNotificationPrefs(user=u) for u in missing],
            ignore_conflicts=True,
        )
        prefs_by_user = {
            p.user_id: p
            for p in UserNotificationPrefs.objects.filter(user_id__in=user_ids)
        }
    result: list[tuple[User, UserNotificationPrefs]] = []
    for u in users:
        prefs = prefs_by_user.get(u.id)
        if prefs is None:
            prefs = ensure_prefs(u)
        result.append((u, prefs))
    return result


def notify_new_order(store: Store, order: Order) -> None:
    """Notify dashboard members with new_order pref enabled."""
    title = f"New order {order.number}"
    title_key = "new_order"
    title_params: dict[str, Any] = {"number": order.number}
    href = f"/dashboard/orders?id={order.id}"
    rows: list[Notification] = []
    for user, prefs in _dashboard_users_with_prefs(store):
        if not prefs.new_order:
            continue
        rows.append(
            Notification(
                store=store,
                user=user,
                kind=Notification.Kind.ORDER,
                title=title[:255],
                title_key=title_key,
                title_params=title_params,
                href=href[:255],
                important=True,
            )
        )
    if rows:
        Notification.objects.bulk_create(rows)


def notify_new_customer(store: Store, customer: StoreCustomer) -> None:
    display_name = customer.display_name
    title = f"New customer {display_name}"
    title_key = "new_customer"
    title_params: dict[str, Any] = {"customer_name": display_name}
    href = f"/dashboard/customers?id={customer.id}"
    rows: list[Notification] = []
    for user, prefs in _dashboard_users_with_prefs(store):
        if not prefs.new_customer:
            continue
        rows.append(
            Notification(
                store=store,
                user=user,
                kind=Notification.Kind.CUSTOMER,
                title=title[:255],
                title_key=title_key,
                title_params=title_params,
                href=href[:255],
                important=False,
            )
        )
    if rows:
        Notification.objects.bulk_create(rows)


def _badge_count(qs_count: int) -> int:
    return min(max(0, qs_count), NAV_BADGE_CAP)


def nav_badges(store: Store, membership: StoreMembership | None) -> dict[str, int]:
    if membership is None:
        return {"orders": 0, "customers": 0}

    orders_qs = Order.objects.filter(store_id=store.id)
    if membership.orders_seen_at is not None:
        orders_qs = orders_qs.filter(created_at__gt=membership.orders_seen_at)
    orders_n = orders_qs.count()

    customers_qs = StoreCustomer.objects.filter(store_id=store.id)
    if membership.customers_seen_at is not None:
        customers_qs = customers_qs.filter(created_at__gt=membership.customers_seen_at)
    customers_n = customers_qs.count()

    return {
        "orders": _badge_count(orders_n),
        "customers": _badge_count(customers_n),
    }


@transaction.atomic
def mark_nav_seen(
    store: Store,
    membership: StoreMembership,
    *,
    section: str,
) -> dict[str, int]:
    key = (section or "").strip().lower()
    if key not in {"orders", "customers"}:
        raise ClientError("VALIDATION_ERROR", "Invalid section", 422)
    m = (
        StoreMembership.objects.select_for_update()
        .filter(pk=membership.pk, store_id=store.id)
        .first()
    )
    if m is None:
        raise ClientError("STORE_FORBIDDEN", "No access to this store", 403)
    now = utc_now()
    if key == "orders":
        m.orders_seen_at = now
        m.save(update_fields=["orders_seen_at"])
    else:
        m.customers_seen_at = now
        m.save(update_fields=["customers_seen_at"])
    return nav_badges(store, m)
