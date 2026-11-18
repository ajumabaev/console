"""Resolve dashboard store for Phase2–5 APIs."""

from __future__ import annotations

from typing import TYPE_CHECKING

from .access import require_store_access, resolve_active_store
from .exceptions import ClientError
from .permissions import DASHBOARD_ROLES

if TYPE_CHECKING:
    from .models import Store, StoreMembership, User


def require_dashboard_store(user: User) -> tuple[Store, StoreMembership | None]:
    store, _membership = resolve_active_store(user, roles=tuple(DASHBOARD_ROLES))
    if store is None:
        raise ClientError("STORE_REQUIRED", "No active store selected", 404)
    return require_store_access(user, store.id, roles=tuple(DASHBOARD_ROLES))
