"""Store subscription / billing services — InPay for paid plans."""

from __future__ import annotations

import logging
from datetime import timedelta
from decimal import Decimal
from typing import Any
from xml.sax.saxutils import escape as xml_escape

from django.conf import settings
from django.db import transaction
from django.http import HttpResponse

from .exceptions import ClientError
from .models import Invoice, Store, StoreSubscription
from .money import ZERO, MONEY_QUANT, money_str
from .payment_methods import METHOD_CLICK, METHOD_PAYME, inpay_configured, method_available
from .period import iso_dt, utc_now
from .public_refs import next_invoice_reference, normalize_legacy_invoice_references

logger = logging.getLogger(__name__)

PLAN_DURATIONS_DAYS: dict[str, int] = {
    StoreSubscription.PlanCode.START: 14,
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
    name = (getattr(settings, "BILLING_PAYEE_NAME", "") or "").strip()[:200] or "StoreBox"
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


def serialize_invoice(inv: Invoice) -> dict[str, Any]:
    return {
        "id": inv.id,
        "date": inv.date.isoformat(),
        "type": str(inv.type),
        "reference": inv.reference,
        "status": str(inv.status),
        "amount": money_str(inv.amount),
        "currency": inv.currency,
        "plan_code": (inv.plan_code or "").strip() or None,
        "plan_name": (inv.plan_name or "").strip() or None,
        "tax_amount": money_str(inv.tax_amount),
        "discount_amount": money_str(inv.discount_amount),
        "total_amount": money_str(inv.total_amount),
        "payee_name": (inv.payee_name or "").strip() or None,
        "payee_details": (inv.payee_details or "").strip() or None,
        "payment_method": (inv.payment_method or "").strip() or None,
        "is_latest": inv.is_latest,
        "paid_at": iso_dt(inv.paid_at) if inv.paid_at else None,
        "created_at": iso_dt(inv.created_at),
    }


def _callback_url(path: str) -> str:
    origin = (getattr(settings, "PUBLIC_ORIGIN", "") or "").rstrip("/")
    if not origin:
        raise ClientError("PAYMENT_UNAVAILABLE", "PUBLIC_ORIGIN is not configured", 503)
    return f"{origin}{path}"


def _lock_subscription(store: Store) -> StoreSubscription:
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
    return _expire_if_needed(sub)


def _activate_subscription(sub: StoreSubscription, *, plan_code: str) -> None:
    now = utc_now()
    days = PLAN_DURATIONS_DAYS[plan_code]
    sub.plan_code = plan_code
    sub.status = StoreSubscription.Status.ACTIVE
    sub.active_until = now + timedelta(days=days)
    if plan_code == StoreSubscription.PlanCode.START:
        sub.start_used = True
    sub.save(update_fields=["plan_code", "status", "active_until", "start_used", "updated_at"])


def _create_unpaid_invoice(
    store: Store,
    *,
    plan_code: str,
    amount: Decimal,
    payment_method: str,
) -> Invoice:
    now = utc_now()
    plan_name = PLAN_NAMES.get(plan_code, plan_code)
    payee_name, payee_details = _billing_payee()
    total_amount = amount.quantize(MONEY_QUANT)
    Invoice.objects.filter(store_id=store.id, is_latest=True).update(is_latest=False)
    return Invoice.objects.create(
        store=store,
        date=now.date(),
        type=Invoice.Type.SUBSCRIPTION,
        reference=next_invoice_reference(store),
        status=Invoice.Status.UNPAID,
        amount=amount,
        currency=store.currency or "UZS",
        plan_code=plan_code,
        plan_name=plan_name[:64],
        tax_amount=ZERO,
        discount_amount=ZERO,
        total_amount=total_amount,
        payee_name=payee_name,
        payee_details=payee_details,
        payment_method=(payment_method or "")[:16],
        is_latest=True,
    )


def _amount_uzs(amount: Decimal) -> int:
    return int(amount.quantize(MONEY_QUANT))


@transaction.atomic
def select_plan(
    store: Store,
    *,
    plan_code: str,
    method: str | None = None,
) -> dict[str, Any]:
    """
    Free plans activate immediately.
    Paid plans (Business) create an unpaid invoice + InPay pay_url — plan activates on webhook/settle.
    """
    code = (plan_code or "").strip().lower()
    allowed = {
        StoreSubscription.PlanCode.START,
        StoreSubscription.PlanCode.BUSINESS,
        StoreSubscription.PlanCode.INDIVIDUAL,
    }
    if code not in allowed:
        raise ClientError("VALIDATION_ERROR", "Invalid plan_code", 422)

    sub = _lock_subscription(store)

    if code == StoreSubscription.PlanCode.START and not start_eligible(sub):
        raise ClientError("PLAN_START_NOT_ELIGIBLE", "Start plan is not available", 400)

    amount = PLAN_AMOUNTS[code]

    # Contact-only / free — no payment rail.
    if amount <= ZERO:
        if code == StoreSubscription.PlanCode.INDIVIDUAL:
            raise ClientError("PLAN_CONTACT_REQUIRED", "Contact support for this plan", 400)
        _activate_subscription(sub, plan_code=code)
        return {
            "plan": serialize_plan(store),
            "pay_url": None,
            "invoice_id": None,
            "already_paid": False,
        }

    method_key = (method or "").strip().lower()
    if method_key not in {METHOD_CLICK, METHOD_PAYME}:
        raise ClientError("PAYMENT_METHOD_REQUIRED", "Choose Click or Payme", 400)
    if not method_available(method_key):
        raise ClientError("PAYMENT_UNAVAILABLE", "Payment method is unavailable", 503)
    if not inpay_configured():
        raise ClientError("PAYMENT_UNAVAILABLE", "inPAY is not configured", 503)

    # Reuse a fresh unpaid invoice for the same plan when possible.
    pending = (
        Invoice.objects.select_for_update()
        .filter(
            store_id=store.id,
            status=Invoice.Status.UNPAID,
            plan_code=code,
            amount=amount,
        )
        .order_by("-id")
        .first()
    )
    if pending is None:
        pending = _create_unpaid_invoice(
            store,
            plan_code=code,
            amount=amount,
            payment_method=method_key,
        )
    else:
        pending.payment_method = method_key
        pending.save(update_fields=["payment_method"])

    from .providers import inpay

    order_id = f"sb-inv-{pending.id}"
    try:
        result = inpay.create_payment(
            amount_uzs=_amount_uzs(amount),
            payment_method=method_key,
            callback_url=_callback_url("/api/billing/inpay/webhook"),
            description=f"StoreBox {PLAN_NAMES.get(code, code)} — {pending.reference}",
            order_id=order_id,
        )
    except ClientError:
        raise
    except Exception as exc:  # noqa: BLE001
        logger.exception("billing_inpay_create_failed invoice=%s", pending.id)
        raise ClientError("PAYMENT_UNAVAILABLE", "Could not create payment", 503) from exc

    provider_ref = str(result.get("provider_ref") or order_id)
    pay_url = str(result.get("pay_url") or "")
    if not pay_url:
        raise ClientError("PAYMENT_UNAVAILABLE", "inPAY did not return a pay URL", 503)

    pending.provider_ref = provider_ref[:128]
    pending.payment_method = method_key
    pending.save(update_fields=["provider_ref", "payment_method"])

    return {
        "plan": serialize_plan(store),
        "pay_url": pay_url,
        "invoice_id": pending.id,
        "invoice": serialize_invoice(pending),
        "already_paid": False,
    }


@transaction.atomic
def settle_invoice_payment(
    invoice: Invoice,
    *,
    metadata: dict[str, Any] | None = None,
) -> Invoice | None:
    """Mark invoice paid + activate plan after InPay confirms payment."""
    _ = metadata
    locked = (
        Invoice.objects.select_for_update()
        .filter(pk=invoice.pk)
        .select_related("store")
        .first()
    )
    if locked is None:
        return None
    if locked.status == Invoice.Status.PAID:
        return locked

    from .providers import inpay

    order_id = f"sb-inv-{locked.id}"
    payload = inpay.remote_paid_payload(locked.provider_ref or "", order_id, str(locked.id))
    meta = metadata if isinstance(metadata, dict) else {}
    # Prefer remote confirmation. Signed webhook may settle only when verified upstream
    # AND remote lookup is unavailable (marked by inpay_webhook_verified).
    if payload is None:
        if meta.get("inpay_poll"):
            return None
        if not meta.get("inpay_webhook_verified"):
            return None

    now = utc_now()
    locked.status = Invoice.Status.PAID
    locked.paid_at = now
    locked.is_latest = True
    Invoice.objects.filter(store_id=locked.store_id, is_latest=True).exclude(pk=locked.pk).update(
        is_latest=False
    )
    locked.save(update_fields=["status", "paid_at", "is_latest"])

    plan_code = (locked.plan_code or "").strip().lower()
    if plan_code in PLAN_DURATIONS_DAYS:
        sub = _lock_subscription(locked.store)
        _activate_subscription(sub, plan_code=plan_code)

    return locked


def settle_invoice_by_provider_ref(provider_ref: str, *, metadata: dict | None = None) -> Invoice | None:
    cleaned = (provider_ref or "").strip()
    if not cleaned:
        return None
    invoice = Invoice.objects.filter(provider_ref=cleaned).order_by("-id").first()
    if invoice is None and cleaned.startswith("sb-inv-"):
        try:
            invoice = Invoice.objects.filter(pk=int(cleaned.split("-")[-1])).first()
        except (TypeError, ValueError):
            invoice = None
    if invoice is None:
        return None
    return settle_invoice_payment(invoice, metadata=metadata)


def get_invoice_payment_status(store: Store, invoice_id: int) -> dict[str, Any]:
    invoice = Invoice.objects.filter(store_id=store.id, pk=invoice_id).first()
    if invoice is None:
        raise ClientError("NOT_FOUND", "Invoice not found", 404)

    if invoice.status != Invoice.Status.PAID and invoice.provider_ref:
        settled = settle_invoice_payment(invoice, metadata={"inpay_poll": True})
        if settled is not None:
            invoice = settled

    return {
        "invoice": serialize_invoice(invoice),
        "plan": serialize_plan(store),
        "paid": invoice.status == Invoice.Status.PAID,
    }


def billing_summary(store: Store) -> dict[str, Any]:
    plan = serialize_plan(store)
    normalize_legacy_invoice_references(store)
    invoices = list(
        Invoice.objects.filter(store_id=store.id, amount__gt=ZERO)
        .order_by("-date", "-id")[:50]
    )
    return {
        "plan": plan,
        "invoices": [serialize_invoice(inv) for inv in invoices],
        "inpay_configured": inpay_configured(),
    }


def render_invoice_receipt(store: Store, invoice_id: int) -> HttpResponse:
    """Real downloadable receipt (HTML) for a paid/unpaid subscription invoice."""
    invoice = Invoice.objects.filter(store_id=store.id, pk=invoice_id).first()
    if invoice is None:
        raise ClientError("NOT_FOUND", "Invoice not found", 404)

    payee_name = (invoice.payee_name or "").strip() or "StoreBox"
    payee_details = (invoice.payee_details or "").strip()
    plan_name = (invoice.plan_name or invoice.plan_code or "").strip() or "—"
    status = (invoice.status or "").strip().upper()
    method = (invoice.payment_method or "").strip().upper() or "—"
    paid_at = iso_dt(invoice.paid_at) if invoice.paid_at else "—"
    store_name = (store.name or "").strip() or f"Store #{store.id}"

    rows = [
        ("Invoice", invoice.reference),
        ("Store", store_name),
        ("Date", invoice.date.isoformat()),
        ("Type", "Subscription"),
        ("Plan", plan_name),
        ("Status", status),
        ("Payment method", method),
        ("Paid at", paid_at),
        ("Subtotal", f"{money_str(invoice.amount)} {invoice.currency}"),
        ("Tax", f"{money_str(invoice.tax_amount)} {invoice.currency}"),
        ("Discount", f"{money_str(invoice.discount_amount)} {invoice.currency}"),
        ("Total", f"{money_str(invoice.total_amount)} {invoice.currency}"),
        ("Payee", payee_name),
    ]
    if payee_details:
        rows.append(("Payee details", payee_details))

    body_rows = "".join(
        (
            "<tr>"
            f"<td style='padding:8px 12px;color:#6b7280;width:40%'>{xml_escape(label)}</td>"
            f"<td style='padding:8px 12px;font-weight:600;color:#111827'>{xml_escape(value)}</td>"
            "</tr>"
        )
        for label, value in rows
    )
    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Receipt {xml_escape(invoice.reference)}</title>
  <style>
    body {{ font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background:#f5f5f4; color:#111827; margin:0; padding:24px; }}
    .card {{ max-width:640px; margin:0 auto; background:#fff; border-radius:16px; padding:28px; box-shadow:0 8px 28px rgba(0,0,0,.08); }}
    h1 {{ margin:0 0 4px; font-size:22px; }}
    .muted {{ color:#6b7280; font-size:13px; margin-bottom:20px; }}
    table {{ width:100%; border-collapse:collapse; }}
    tr + tr td {{ border-top:1px solid #f3f4f6; }}
    .stamp {{ margin-top:20px; display:inline-block; padding:6px 12px; border-radius:999px; font-size:12px; font-weight:700;
      background:{"#dcfce7" if invoice.status == Invoice.Status.PAID else "#fef3c7"};
      color:{"#166534" if invoice.status == Invoice.Status.PAID else "#92400e"}; }}
  </style>
</head>
<body>
  <div class="card">
    <h1>Payment receipt</h1>
    <p class="muted">StoreBox subscription invoice</p>
    <table>{body_rows}</table>
    <div class="stamp">{xml_escape(status)}</div>
  </div>
</body>
</html>
"""
    response = HttpResponse(html, content_type="text/html; charset=utf-8")
    filename = f"{invoice.reference or f'invoice-{invoice.id}'}.html"
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    return response
