"""Store subscription / billing services."""

from __future__ import annotations

from datetime import timedelta
from decimal import Decimal
from typing import Any

from django.conf import settings
from django.db import transaction

from .exceptions import ClientError
from .models import Invoice, Store, StoreSubscription
from .money import ZERO, MONEY_QUANT, money_str
from .period import iso_dt, utc_now

PLAN_DURATIONS_DAYS: dict[str, int] = {
    StoreSubscription.PlanCode.START: 7,
    StoreSubscription.PlanCode.BUSINESS: 30,
    StoreSubscription.PlanCode.INDIVIDUAL: 30,
}

PLAN_AMOUNTS: dict[str, Decimal] = {
    StoreSubscription.PlanCode.START: ZERO,
    StoreSubscription.PlanCode.BUSINESS: Decimal("99000.00"),
    StoreSubscription.PlanCode.INDIVIDUAL: ZERO,
}

PLAN_NAMES: dict[str, str] = {
    StoreSubscription.PlanCode.START: "Start",
    StoreSubscription.PlanCode.BUSINESS: "Business",
    StoreSubscription.PlanCode.INDIVIDUAL: "Individual",
}


def _billing_payee() -> tuple[str, str]:
    name = (getattr(settings, "BILLING_PAYEE_NAME", "") or "").strip()[:200]
    details = (getattr(settings, "BILLING_PAYEE_DETAILS", "") or "").strip()
    return name, details


def get_or_create_subscription(store: Store) -> StoreSubscription:
    sub, _ = StoreSubscription.objects.get_or_create(
        store=store,
        defaults={
            "plan_code": StoreSubscription.PlanCode.START,
            "status": StoreSubscription.Status.NONE,
            "active_until": None,
            "start_used": False,
        },
    )
    return sub


def _expire_if_needed(sub: StoreSubscription) -> StoreSubscription:
    now = utc_now()
    if (
        sub.status == StoreSubscription.Status.ACTIVE
        and sub.active_until is not None
        and sub.active_until < now
    ):
        sub.status = StoreSubscription.Status.EXPIRED
        sub.save(update_fields=["status", "updated_at"])
    return sub


def start_eligible(sub: StoreSubscription) -> bool:
    if sub.start_used:
        return False
    if sub.status == StoreSubscription.Status.EXPIRED and sub.plan_code == StoreSubscription.PlanCode.START:
        return False
    return True


def serialize_plan(store: Store) -> dict[str, Any]:
    sub = _expire_if_needed(get_or_create_subscription(store))
    return {
        "code": sub.plan_code,
        "status": sub.status,
        "active_until": iso_dt(sub.active_until),
        "start_eligible": start_eligible(sub),
    }


def plan_allows_dashboard(store: Store) -> bool:
    sub = _expire_if_needed(get_or_create_subscription(store))
    return sub.status == StoreSubscription.Status.ACTIVE


def assert_plan_active(store: Store) -> None:
    if not plan_allows_dashboard(store):
        raise ClientError("PLAN_REQUIRED", "Active plan is required", 403)


@transaction.atomic
def select_plan(store: Store, *, plan_code: str) -> dict[str, Any]:
    code = (plan_code or "").strip().lower()
    allowed = {
        StoreSubscription.PlanCode.START,
        StoreSubscription.PlanCode.BUSINESS,
        StoreSubscription.PlanCode.INDIVIDUAL,
    }
    if code not in allowed:
        raise ClientError("VALIDATION_ERROR", "Invalid plan_code", 422)

    sub = (
        StoreSubscription.objects.select_for_update()
        .filter(store_id=store.id)
        .first()
    )
    if sub is None:
        sub = StoreSubscription.objects.create(
            store=store,
            plan_code=StoreSubscription.PlanCode.START,
            status=StoreSubscription.Status.NONE,
        )
        sub = StoreSubscription.objects.select_for_update().get(pk=sub.pk)

    sub = _expire_if_needed(sub)

    if code == StoreSubscription.PlanCode.START and not start_eligible(sub):
        raise ClientError("PLAN_START_NOT_ELIGIBLE", "Start plan is not available", 400)

    now = utc_now()
    days = PLAN_DURATIONS_DAYS[code]
    amount = PLAN_AMOUNTS[code]
    tax_amount = ZERO
    discount_amount = ZERO
    total_amount = (amount - discount_amount + tax_amount).quantize(MONEY_QUANT)
    plan_name = PLAN_NAMES.get(code, code)
    payee_name, payee_details = _billing_payee()

    # Free trial / zero-amount plans are not payments — no invoice row.
    if amount > ZERO:
        Invoice.objects.filter(store_id=store.id, is_latest=True).update(is_latest=False)
        reference = f"INV-{store.id}-{now.strftime('%Y%m%d%H%M%S')}"
        Invoice.objects.create(
            store=store,
            date=now.date(),
            type=Invoice.Type.SUBSCRIPTION,
            reference=reference,
            status=Invoice.Status.PAID,
            amount=amount,
            currency=store.currency or "UZS",
            plan_code=code,
            plan_name=plan_name[:64],
            tax_amount=tax_amount,
            discount_amount=discount_amount,
            total_amount=total_amount,
            payee_name=payee_name,
            payee_details=payee_details,
            is_latest=True,
        )

    sub.plan_code = code
    sub.status = StoreSubscription.Status.ACTIVE
    sub.active_until = now + timedelta(days=days)
    if code == StoreSubscription.PlanCode.START:
        sub.start_used = True
    sub.save(update_fields=["plan_code", "status", "active_until", "start_used", "updated_at"])

    return serialize_plan(store)


def billing_summary(store: Store) -> dict[str, Any]:
    plan = serialize_plan(store)
    invoices = list(
        Invoice.objects.filter(store_id=store.id, amount__gt=ZERO)
        .order_by("-date", "-id")[:50]
    )
    return {
        "plan": plan,
        "invoices": [
            {
                "id": inv.id,
                "date": inv.date.isoformat(),
                "type": inv.type,
                "reference": inv.reference,
                "status": inv.status,
                "amount": money_str(inv.amount),
                "currency": inv.currency,
                "plan_code": (inv.plan_code or "").strip() or None,
                "plan_name": (inv.plan_name or "").strip() or None,
                "tax_amount": money_str(inv.tax_amount),
                "discount_amount": money_str(inv.discount_amount),
                "total_amount": money_str(inv.total_amount),
                "payee_name": (inv.payee_name or "").strip() or None,
                "payee_details": (inv.payee_details or "").strip() or None,
                "is_latest": inv.is_latest,
                "created_at": iso_dt(inv.created_at),
            }
            for inv in invoices
        ],
    }
