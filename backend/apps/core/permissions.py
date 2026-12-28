"""Build dashboard permission strings from platform_admin + membership role."""

from __future__ import annotations

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from .models import StoreMembership, User

PLATFORM_ADMIN_PERMS = (
    "list_all_stores",
    "impersonate_read_any_store_context",
    "set_platform_maintenance",
    "freeze_any_store",
    "ban_any_user",
    "access_dashboard_shell",
)

OWNER_PERMS = (
    "access_dashboard_shell",
    "manage_store_settings",
    "manage_members_managers",
    "full_catalog",
    "full_orders",
    "bot_settings",
    "analytics",
    "transfer_or_delete_store_later",
)

MANAGER_PERMS = (
    "access_dashboard_shell",
    "catalog_crud",
    "orders_mutate",
    "customers_read",
    "analytics_read",
    "bot_operate_limited",
    "no_billing",
    "no_member_owner_changes",
    "no_store_delete",
)

DASHBOARD_ROLES = frozenset({"owner", "manager"})


def build_permissions(
    *,
    user: User,
    membership: StoreMembership | None = None,
) -> list[str]:
    perms: list[str] = []
    if user.is_platform_admin:
        perms.extend(PLATFORM_ADMIN_PERMS)
    role = membership.role if membership and membership.is_active else None
    if role == "owner":
        perms.extend(OWNER_PERMS)
    elif role == "manager":
        perms.extend(MANAGER_PERMS)
    # customer → no dashboard permissions
    # Deduplicate while preserving order
    seen: set[str] = set()
    out: list[str] = []
    for p in perms:
        if p not in seen:
            seen.add(p)
            out.append(p)
    return out


def can_access_dashboard(*, user: User, membership: StoreMembership | None) -> bool:
    if user.is_platform_admin:
        return True
    if user.ops_role:
        return True
    if membership is None or not membership.is_active:
        return False
    return membership.role in DASHBOARD_ROLES


def session_role(*, user: User, membership: StoreMembership | None) -> str | None:
    """Role for companion session cookie: owner|manager|platform_admin."""
    if user.is_platform_admin and (membership is None or membership.role == "customer"):
        return "platform_admin"
    if membership and membership.is_active and membership.role in DASHBOARD_ROLES:
        return membership.role
    if user.is_platform_admin:
        return "platform_admin"
    if user.ops_role:
        return "manager"
    return None
