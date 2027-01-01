"""Access policy: maintenance, blocked-user gating, tenant isolation."""

from __future__ import annotations

from typing import TYPE_CHECKING

from .exceptions import ClientError

if TYPE_CHECKING:
    from .models import Store, StoreMembership, User

MAINTENANCE_ALLOW_PREFIXES = (
    "/health",
    "/auth/",
    "/public/",
    "/webhooks/",
)

MUTATION_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
DASHBOARD_ACCESS_ROLES = ("owner", "manager")


def is_maintenance_active() -> bool:
    from .services import get_or_create_app_config

    cfg = get_or_create_app_config()
    return bool(cfg.maintenance_mode)


def enforce_client_access(*, user, path: str, method: str) -> None:
    normalized = path[len("/api") :] if path.startswith("/api") else path
    if not normalized.startswith("/"):
        normalized = f"/{normalized}"

    if user is not None and not getattr(user, "is_active", True):
        raise ClientError("USER_BLOCKED", "User is blocked", 403)

    if getattr(user, "is_partner", False) and user.account_frozen and method.upper() in MUTATION_METHODS:
        raise ClientError("PARTNER_FROZEN", "Your account is frozen: read-only access", 403)

    if not is_maintenance_active():
        return

    if any(normalized.startswith(p) for p in MAINTENANCE_ALLOW_PREFIXES):
        return

    if method.upper() not in MUTATION_METHODS:
        if method.upper() == "GET":
            return

    if user is not None and getattr(user, "is_platform_admin", False):
        return

    raise ClientError("MAINTENANCE_MODE", "Service is under maintenance", 503)


def require_store_access(
    user: User,
    store_id: int,
    roles: tuple[str, ...] = DASHBOARD_ACCESS_ROLES,
) -> tuple[Store, StoreMembership | None]:
    """Enforce store-scoped access. Platform admin may open any store without membership."""
    from .models import Store, StoreMembership

    store = Store.objects.filter(pk=store_id).first()
    if store is None:
        raise ClientError("STORE_NOT_FOUND", "Store not found", 404)

    membership = (
        StoreMembership.objects.filter(user=user, store_id=store.id, is_active=True)
        .select_related("store")
        .first()
    )

    if user.is_platform_admin:
        return store, membership

    if membership is None or membership.role not in roles:
        raise ClientError("STORE_FORBIDDEN", "No access to this store", 403)

    return store, membership


def resolve_active_store(
    user: User,
    *,
    preferred_store_id: int | None = None,
    roles: tuple[str, ...] = DASHBOARD_ACCESS_ROLES,
) -> tuple[Store | None, StoreMembership | None]:
    """Resolve current dashboard store + membership (platform_admin may have store w/o membership)."""
    from .models import Store, StoreMembership

    qs = (
        StoreMembership.objects.filter(
            user=user,
            is_active=True,
            role__in=list(roles),
        )
        .select_related("store")
        .order_by("id")
    )

    if preferred_store_id is not None:
        m = qs.filter(store_id=preferred_store_id).first()
        if m:
            return m.store, m

    if user.current_store_id:
        m = qs.filter(store_id=user.current_store_id).first()
        if m:
            return m.store, m
        if user.is_platform_admin:
            store = Store.objects.filter(pk=user.current_store_id).first()
            if store is not None:
                return store, None

    m = qs.first()
    if m:
        return m.store, m

    if user.is_platform_admin and user.current_store_id:
        store = Store.objects.filter(pk=user.current_store_id).first()
        return store, None

    return None, None
