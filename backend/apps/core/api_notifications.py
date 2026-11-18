"""Notifications API."""

from __future__ import annotations

from ninja import Router

from . import notification_services
from .api_helpers import require_store_user

router = Router(tags=["notifications"])


@router.get("/notifications")
def notifications_list(request, page: int = 1, page_size: int = 20):
    user, store, _membership = require_store_user(request, require_active_plan=False)
    return notification_services.list_notifications(
        store, user, page=page, page_size=page_size
    )


@router.post("/notifications/{notification_id}/read")
def notifications_mark_read(request, notification_id: int):
    user, store, _membership = require_store_user(request, require_active_plan=False)
    return notification_services.mark_read(store, user, notification_id)


@router.post("/notifications/read-all")
def notifications_mark_all_read(request):
    user, store, _membership = require_store_user(request, require_active_plan=False)
    return notification_services.mark_all_read(store, user)
