"""Storefront StoreCustomer phone OTP (Telegram identity + device-bound codes)."""

from __future__ import annotations

import logging
from typing import Any

from .exceptions import ClientError
from .models import StoreCustomer
from .otp_delivery import deliver_otp, generate_otp_code
from .otp_limits import (
    OTP_TTL_SEC,
    assert_hidden_send_cooldown,
    otp_cooldown_sec,
    phone_log_ref,
    record_hidden_send_cooldown,
)
from .otp_session import (
    account_key_store_customer,
    issue_otp_session,
    revoke_otp_session,
    verify_otp_session,
)
from .phones import normalize_uz_phone, uz_local_digits
from .public_storefront_services import (
    _serialize_public_customer,
    _soft_telegram_user,
    resolve_public_store,
    sync_customer_from_telegram,
)
from .redis_client import get_redis
from .store_customer_access import enforce_customer_access

logger = logging.getLogger(__name__)

PURPOSE = "customer_phone"


def _pending_phone_key(store_id: int, customer_id: int) -> str:
    return f"storebox:cust:phone:pending:{store_id}:{customer_id}"


def _cooldown_key(store_id: int, customer_id: int) -> str:
    return f"storebox:cust:phone:cd:{store_id}:{customer_id}"


def _require_customer(
    slug: str,
    *,
    telegram_init_data: str | None,
) -> tuple[Any, StoreCustomer]:
    store = resolve_public_store(slug)
    init = (telegram_init_data or "").strip()
    if not init:
        raise ClientError("TELEGRAM_REQUIRED", "Telegram init data required", 401)
    tg_user = _soft_telegram_user(store, init)
    if tg_user is None:
        raise ClientError("TELEGRAM_INVALID", "Invalid Telegram session", 401)
    customer = sync_customer_from_telegram(store, tg_user)
    enforce_customer_access(customer, mode="mutate")
    return store, customer


def mask_phone(phone_e164: str) -> str:
    local = uz_local_digits(phone_e164)
    if len(local) < 4:
        return "+998•••"
    return f"+998•••{local[-4:]}"


def request_customer_phone_otp(
    slug: str,
    *,
    telegram_init_data: str | None,
    phone: str | None,
    device_fp: str,
    client_ip: str = "",
    locale: str = "en",
) -> dict[str, Any]:
    store, customer = _require_customer(slug, telegram_init_data=telegram_init_data)
    raw_phone = (phone or customer.phone or "").strip()
    if not raw_phone:
        raise ClientError("PHONE_REQUIRED", "Phone is required", 400)
    phone_e164 = normalize_uz_phone(raw_phone)

    taken = (
        StoreCustomer.objects.filter(store_id=store.id, phone=phone_e164)
        .exclude(id=customer.id)
        .exists()
    )
    if taken:
        raise ClientError("PHONE_TAKEN", "This phone is already linked to another account", 409)

    r = get_redis()
    cd_key = _cooldown_key(store.id, customer.id)
    if r.exists(cd_key):
        raise ClientError("OTP_COOLDOWN", "Wait before requesting another code", 429)

    device = (device_fp or "").strip()
    if not device:
        raise ClientError("DEVICE_REQUIRED", "Device id required", 400)

    assert_hidden_send_cooldown(purpose=PURPOSE, subject=phone_e164, device_fp=device)

    account_key = account_key_store_customer(store.id, customer.id)
    code = generate_otp_code()
    r.setex(_pending_phone_key(store.id, customer.id), OTP_TTL_SEC, phone_e164)
    r.setex(cd_key, otp_cooldown_sec(), "1")
    record_hidden_send_cooldown(purpose=PURPOSE, subject=phone_e164, device_fp=device)

    try:
        delivery = deliver_otp(
            purpose=PURPOSE,
            phone_e164=phone_e164,
            code=code,
            client_ip=client_ip,
        )
        issue_otp_session(
            purpose=PURPOSE,
            subject=phone_e164,
            account_key=account_key,
            device_fp=device,
            code=code,
        )
    except ClientError:
        r.delete(_pending_phone_key(store.id, customer.id), cd_key)
        revoke_otp_session(purpose=PURPOSE, subject=phone_e164, account_key=account_key)
        raise

    logger.info(
        "customer_phone_otp store_id=%s customer_id=%s phone_ref=%s",
        store.id,
        customer.id,
        phone_log_ref(phone_e164),
    )
    out: dict[str, Any] = {
        "ok": True,
        "phone_masked": mask_phone(phone_e164),
        "expires_in": OTP_TTL_SEC,
    }
    if delivery.get("dev_code"):
        out["dev_code"] = delivery["dev_code"]
        out["auto_accept"] = True
    return out


def confirm_customer_phone_otp(
    slug: str,
    *,
    telegram_init_data: str | None,
    code: str,
    device_fp: str,
    locale: str = "en",
) -> dict[str, Any]:
    store, customer = _require_customer(slug, telegram_init_data=telegram_init_data)
    r = get_redis()
    pending_raw = r.get(_pending_phone_key(store.id, customer.id))
    if not pending_raw:
        raise ClientError("OTP_EXPIRED", "Code expired. Request a new one.", 400)
    phone_e164 = normalize_uz_phone(str(pending_raw))

    account_key = account_key_store_customer(store.id, customer.id)
    verify_otp_session(
        purpose=PURPOSE,
        subject=phone_e164,
        account_key=account_key,
        device_fp=device_fp,
        code=code,
        consume=True,
    )

    taken = (
        StoreCustomer.objects.filter(store_id=store.id, phone=phone_e164)
        .exclude(id=customer.id)
        .exists()
    )
    if taken:
        r.delete(_pending_phone_key(store.id, customer.id), _cooldown_key(store.id, customer.id))
        raise ClientError("PHONE_TAKEN", "This phone is already linked to another account", 409)

    customer.phone = phone_e164
    customer.phone_verified = True
    customer.save(update_fields=["phone", "phone_verified"])

    r.delete(_pending_phone_key(store.id, customer.id), _cooldown_key(store.id, customer.id))
    user = _serialize_public_customer(customer, locale=locale)
    return {"ok": True, "user": user}