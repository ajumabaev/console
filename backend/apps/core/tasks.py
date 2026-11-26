"""Periodic / background Celery tasks for StoreBox SaaS."""

from __future__ import annotations

import logging

from celery import shared_task

logger = logging.getLogger(__name__)


@shared_task
def expire_store_subscriptions() -> dict:
    """Mark ACTIVE subscriptions past active_until as EXPIRED (bulk)."""
    from .billing_services import _expire_if_needed
    from .models import StoreSubscription
    from .period import utc_now

    now = utc_now()
    qs = StoreSubscription.objects.filter(
        status=StoreSubscription.Status.ACTIVE,
        active_until__isnull=False,
        active_until__lt=now,
    )
    expired = 0
    for sub in qs.iterator():
        before = sub.status
        _expire_if_needed(sub)
        if sub.status != before:
            expired += 1
    return {"expired": expired}


@shared_task
def reconcile_pending_inpay_invoices() -> dict:
    """Backup poll: settle unpaid InPay invoices already paid remotely."""
    from .billing_services import settle_invoice_payment
    from .models import Invoice

    qs = (
        Invoice.objects.filter(status=Invoice.Status.UNPAID)
        .exclude(provider_ref="")
        .order_by("id")[:40]
    )
    settled = 0
    skipped = 0
    for invoice in qs:
        try:
            result = settle_invoice_payment(invoice, metadata={"inpay_poll": True})
        except Exception:  # noqa: BLE001 — never crash the worker loop
            logger.exception("reconcile_pending_inpay_invoice_failed id=%s", invoice.id)
            skipped += 1
            continue
        if result is not None and result.status == Invoice.Status.PAID:
            settled += 1
        else:
            skipped += 1
    return {"settled": settled, "skipped": skipped}


@shared_task
def reconcile_pending_storefront_payments() -> dict:
    """Backup poll for storefront Click/Payme checkout sessions."""
    from .models import StorefrontPayment
    from .storefront_payment_services import settle_storefront_payment

    qs = (
        StorefrontPayment.objects.filter(status=StorefrontPayment.Status.PENDING)
        .exclude(provider_ref="")
        .order_by("created_at")[:40]
    )
    settled = 0
    skipped = 0
    for payment in qs:
        try:
            result = settle_storefront_payment(payment, metadata={"inpay_poll": True})
        except Exception:  # noqa: BLE001
            logger.exception("reconcile_storefront_payment_failed id=%s", payment.id)
            skipped += 1
            continue
        if result is not None and result.status == StorefrontPayment.Status.SUCCEEDED:
            settled += 1
        else:
            skipped += 1
    return {"settled": settled, "skipped": skipped}


@shared_task(bind=True, max_retries=3, default_retry_delay=20)
def sync_bot_telegram_profile_task(self, store_id: int) -> dict:
    """Heavy Telegram profile/commands sync — keep HTTP handlers snappy."""
    from .bot_services import serialize_bot
    from .webhook_services import apply_running_bot_profile_sync
    from .crypto import decrypt_text
    from .models import Store, StoreBot

    store = Store.objects.filter(pk=store_id).select_related("bot").first()
    if store is None:
        return {"ok": False, "reason": "store_missing"}
    bot = getattr(store, "bot", None)
    if bot is None or not bot.is_running or not bot.token_encrypted:
        return {"ok": False, "reason": "bot_not_ready"}
    plain = decrypt_text(bot.token_encrypted)
    if not plain:
        return {"ok": False, "reason": "decrypt_failed"}
    try:
        bot = apply_running_bot_profile_sync(store, bot, plain)
    except Exception as exc:  # noqa: BLE001
        logger.exception("sync_bot_telegram_profile_failed store_id=%s", store_id)
        raise self.retry(exc=exc) from exc
    return {"ok": True, "bot": serialize_bot(bot)}


@shared_task(bind=True, max_retries=3, default_retry_delay=15)
def build_media_derivatives_task(self, asset_id: str) -> dict:
    """Pre-size WebP cover variants off the upload request."""
    from .media_derivatives import ensure_media_derivatives
    from .models import MediaAsset, MediaKind

    asset = MediaAsset.objects.filter(pk=asset_id).first()
    if asset is None or asset.kind != MediaKind.IMAGE or not asset.file:
        return {"ok": False, "reason": "not_applicable"}
    try:
        keys = ensure_media_derivatives(asset)
    except Exception as exc:  # noqa: BLE001
        logger.exception("build_media_derivatives_failed asset_id=%s", asset_id)
        raise self.retry(exc=exc) from exc
    return {"ok": True, "variants": len(keys)}


@shared_task
def ping_worker() -> dict:
    """Smoke-check that the worker can load Django + Redis."""
    return {"ok": True}
