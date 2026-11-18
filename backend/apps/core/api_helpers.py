"""Shared thin helpers for Phase2–5 routers."""

from __future__ import annotations

from django.http import HttpRequest

from .access import enforce_client_access
from .billing_services import assert_plan_active
from .exceptions import ClientError
from .jwt_auth import extract_access_token
from .services import get_user_from_access
from .store_context import require_dashboard_store


def require_store_user(request: HttpRequest, *, require_active_plan: bool = True):
    from .identity import touch_last_seen

    token = extract_access_token(request)
    user = get_user_from_access(token)
    if user is None:
        raise ClientError("AUTH_REQUIRED", "Authentication required", 401)
    if not user.is_active:
        raise ClientError("USER_BLOCKED", "User is blocked", 403)
    enforce_client_access(user=user, path=request.path, method=request.method)
    touch_last_seen(user_id=user.id)
    store, membership = require_dashboard_store(user)
    if require_active_plan:
        assert_plan_active(store)
    return user, store, membership
