"""Shared thin helpers for Phase2–5 routers."""

from __future__ import annotations

import logging

from django.http import HttpRequest
from zoneinfo import ZoneInfo

from .access import enforce_client_access
from .billing_services import assert_plan_active
from .exceptions import ClientError
from .jwt_auth import extract_access_token
from .services import get_user_from_access
from .store_context import require_dashboard_store

logger = logging.getLogger(__name__)


def require_platform_admin(request: HttpRequest):
    """Authenticated platform admin — no tenant store context."""
    from .identity import touch_last_seen

    token = extract_access_token(request)
    user = get_user_from_access(token)
    if user is None:
        raise ClientError("AUTH_REQUIRED", "Authentication required", 401)
    if not user.is_active:
        raise ClientError("USER_BLOCKED", "User is blocked", 403)
    if not user.is_platform_admin:
        raise ClientError("FORBIDDEN", "Platform admin required", 403)
    enforce_client_access(user=user, path=request.path, method=request.method)
    touch_last_seen(user_id=user.id)
    store_id = request.GET.get("store_id") if request.method == "GET" else None
    logger.info(
        "platform_api_access user_id=%s method=%s path=%s store_id=%s",
        user.id,
        request.method,
        request.path,
        store_id or "",
    )
    return user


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


def resolve_reporting_timezone(
    request: HttpRequest,
    *,
    query_timezone: str | None = None,
    user=None,
) -> ZoneInfo:
    from .utils_timezone import resolve_reporting_timezone as _resolve

    return _resolve(request, query_timezone=query_timezone, user=user)
