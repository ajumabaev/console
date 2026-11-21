"""Billing / plan selection API + InPay webhook."""

from __future__ import annotations

import json
import logging

from django.http import HttpRequest, HttpResponse, JsonResponse
from ninja import Router, Schema

from . import billing_services
from .api_helpers import require_store_user
from .exceptions import ClientError
from .models import StoreMembership
from .payment_methods import inpay_configured, resolve_inpay_webhook_secret
from .services import invalidate_user_read_cache

logger = logging.getLogger(__name__)

router = Router(tags=["billing"])


class SelectPlanIn(Schema):
    plan_code: str
    method: str | None = None


def _invalidate_store_members(store_id: int, extra_user_id: int | None = None) -> None:
    member_ids = StoreMembership.objects.filter(
        store_id=store_id, is_active=True
    ).values_list("user_id", flat=True)
    ids = set(member_ids)
    if extra_user_id is not None:
        ids.add(extra_user_id)
    for uid in ids:
        invalidate_user_read_cache(uid)


@router.get("/billing/summary")
def billing_summary(request):
    _user, store, _membership = require_store_user(request, require_active_plan=False)
    return billing_services.billing_summary(store)


@router.post("/billing/select-plan")
def billing_select_plan(request, body: SelectPlanIn):
    user, store, _membership = require_store_user(request, require_active_plan=False)
    result = billing_services.select_plan(
        store,
        plan_code=body.plan_code,
        method=body.method,
    )
    # Free activation updates plan immediately — bust caches.
    if not result.get("pay_url"):
        _invalidate_store_members(store.id, user.id)
    return result


@router.get("/billing/invoices/{invoice_id}/status")
def billing_invoice_status(request, invoice_id: int):
    user, store, _membership = require_store_user(request, require_active_plan=False)
    payload = billing_services.get_invoice_payment_status(store, invoice_id)
    if payload.get("paid"):
        _invalidate_store_members(store.id, user.id)
    return payload


@router.get("/billing/invoices/{invoice_id}/receipt")
def billing_invoice_receipt(request, invoice_id: int):
    _user, store, _membership = require_store_user(request, require_active_plan=False)
    return billing_services.render_invoice_receipt(store, invoice_id)


@router.post("/billing/inpay/webhook")
def billing_inpay_webhook(request: HttpRequest):
    """InPay settlement callback for subscription invoices."""
    from .providers import inpay

    raw = request.body.decode("utf-8", errors="replace")
    try:
        data = json.loads(raw) if raw else {}
    except json.JSONDecodeError:
        logger.warning("billing_inpay_webhook_bad_json")
        return JsonResponse({"ok": False, "detail": "invalid json"}, status=400)
    if not isinstance(data, dict):
        return JsonResponse({"ok": False, "detail": "invalid payload"}, status=400)

    if not inpay_configured():
        logger.warning("billing_inpay_webhook_merchant_missing")
        return JsonResponse({"ok": False}, status=503)

    header_sig = (
        request.headers.get("X-Inpay-Signature")
        or request.headers.get("X-Signature")
        or request.headers.get("X-Hub-Signature-256")
        or ""
    )
    secret = resolve_inpay_webhook_secret()
    if not secret:
        logger.warning("billing_inpay_webhook_secret_missing")
        return JsonResponse({"ok": False, "detail": "webhook secret required"}, status=503)
    if not inpay.verify_webhook_signature(raw, header_sig, payload=data):
        logger.warning("billing_inpay_webhook_bad_signature")
        return JsonResponse({"ok": False, "detail": "bad signature"}, status=401)

    nested = data.get("data") if isinstance(data.get("data"), dict) else {}
    provider_ref = str(
        data.get("order_id")
        or data.get("id")
        or nested.get("order_id")
        or nested.get("id")
        or ""
    ).strip()
    our_id = str(data.get("merchant_order_id") or nested.get("merchant_order_id") or "").strip()

    status = str(data.get("status") or nested.get("status") or "").strip().lower()
    is_paid = bool(data.get("is_paid") or nested.get("is_paid")) or status in {
        "success",
        "paid",
        "succeeded",
    }
    if not is_paid:
        return JsonResponse({"ok": True, "ignored": True})

    invoice = None
    for candidate in (provider_ref, our_id):
        if not candidate:
            continue
        invoice = billing_services.settle_invoice_by_provider_ref(
            candidate,
            metadata={"inpay_webhook": data, "inpay_webhook_verified": True},
        )
        if invoice is not None:
            break

    if invoice is None:
        logger.warning(
            "billing_inpay_webhook_unmatched ref=%s our_id=%s",
            provider_ref[:40],
            our_id[:40],
        )
        return JsonResponse({"ok": True, "matched": False})

    _invalidate_store_members(invoice.store_id)
    return JsonResponse({"ok": True, "invoice_id": invoice.id})
