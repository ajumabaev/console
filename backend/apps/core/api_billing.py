"""Billing / plan selection API."""

from __future__ import annotations

from ninja import Router, Schema

from . import billing_services
from .api_helpers import require_store_user
from .models import StoreMembership
from .services import invalidate_user_read_cache

router = Router(tags=["billing"])


class SelectPlanIn(Schema):
    plan_code: str


@router.get("/billing/summary")
def billing_summary(request):
    _user, store, _membership = require_store_user(request, require_active_plan=False)
    return billing_services.billing_summary(store)


@router.post("/billing/select-plan")
def billing_select_plan(request, body: SelectPlanIn):
    user, store, _membership = require_store_user(request, require_active_plan=False)
    plan = billing_services.select_plan(store, plan_code=body.plan_code)
    member_ids = StoreMembership.objects.filter(
        store_id=store.id, is_active=True
    ).values_list("user_id", flat=True)
    for uid in set(member_ids) | {user.id}:
        invalidate_user_read_cache(uid)
    return plan
