from __future__ import annotations

import hashlib
import logging
from typing import Literal

from django.http import HttpRequest, JsonResponse
from ninja import NinjaAPI, Router, Schema
from ninja.errors import ValidationError as NinjaValidationError

from .access import enforce_client_access
from .api_analytics import router as analytics_router
from .api_billing import router as billing_router
from .api_platform import router as platform_router
from .api_catalog import router as catalog_router
from .api_notifications import router as notifications_router
from .api_orders import router as orders_router
from .ops_routes import router as ops_router
from .partner_admin import router as partner_admin_router
from .device_fingerprint import device_fp_from_request
from .exceptions import ClientError
from .public_storefront_services import (
    CART_TTL_SEC,
    add_public_cart_item,
    cart_cookie_name,
    checkout_public_cart,
    clear_public_cart,
    get_public_cart,
    get_public_catalog_nav,
    get_public_catalog_product,
    get_public_channel_subscription,
    get_public_order,
    get_public_product,
    get_public_search_meta,
    get_public_store_config,
    get_public_store_me,
    get_public_storefront,
    list_public_banners,
    list_public_catalog_products,
    list_market_customer_orders,
    list_public_orders,
    list_public_products,
    list_public_products_by_slugs,
    list_public_related_products,
    login_public_store_telegram,
    resolve_public_store,
    set_public_cart_item_quantity,
)
from .jwt_auth import (
    REFRESH_COOKIE,
    clear_auth_cookies,
    extract_access_token,
    revoke_refresh_token,
    set_auth_cookies,
    set_session_cookie,
)
from .password_otp import (
    request_password_reset,
    reset_password_with_token,
    verify_password_reset_otp,
)
from .register_otp import (
    resend_registration_otp,
    start_registration,
    verify_registration,
)
from .api_helpers import require_store_user
from .services import (
    auth_session_payload,
    change_password,
    get_user_from_access,
    list_stores_for_user,
    login_user,
    mark_user_nav_seen,
    me_payload,
    patch_current_store,
    patch_me,
    patch_notification_prefs,
    public_config,
    refresh_session,
    select_store,
)
from .store_delivery_services import save_store_delivery_settings
from .store_notify_services import update_store_notify_telegram, verify_store_notify_telegram
from .store_payment_services import reveal_store_payment_method, save_store_payment_method
from .store_customer_otp import confirm_customer_phone_otp, request_customer_phone_otp
from .store_setup_services import complete_store_setup

api = NinjaAPI(title="Console API", csrf=False)
router = Router()
logger = logging.getLogger(__name__)

MeViewParam = Literal["shell", "settings"]


class RegisterIn(Schema):
    first_name: str
    last_name: str = ""
    phone: str
    password: str
    store_name: str | None = None
    locale: str | None = None


class RegisterVerifyIn(Schema):
    phone: str
    code: str


class RegisterResendIn(Schema):
    phone: str


class PublicPhoneOtpRequestIn(Schema):
    phone: str | None = None


class PublicPhoneOtpConfirmIn(Schema):
    code: str


class LoginIn(Schema):
    phone: str
    password: str


class SelectStoreIn(Schema):
    store_id: int


class MePatchIn(Schema):
    first_name: str | None = None
    last_name: str | None = None
    photo_url: str | None = None
    photo_media_id: str | None = None
    locale: str | None = None
    timezone: str | None = None


class ChangePasswordIn(Schema):
    current_password: str
    new_password: str


class PasswordForgotIn(Schema):
    phone: str


class PasswordForgotVerifyIn(Schema):
    phone: str
    code: str


class PasswordResetIn(Schema):
    reset_token: str
    new_password: str


class NotificationPrefsPatchIn(Schema):
    new_order: bool | None = None
    low_stock: bool | None = None
    new_customer: bool | None = None
    broadcast_done: bool | None = None


class NavSeenIn(Schema):
    section: str


class CurrentStorePatchIn(Schema):
    name: str | None = None
    description: str | None = None


class StoreSetupIn(Schema):
    name: str
    description: str = ""
    bot_token: str = ""
    bot_username: str = ""


class StorePaymentMethodIn(Schema):
    card_number: str
    holder_first_name: str
    holder_last_name: str


class StoreNotifyIn(Schema):
    notify_telegram: str


class StoreDeliveryIn(Schema):
    free: bool = True
    price: str = "0"


class PublicOrderCustomerIn(Schema):
    display_name: str
    phone: str
    telegram_id: int | None = None


class PublicOrderItemIn(Schema):
    product_id: int
    quantity: int


class PublicOrderCreateIn(Schema):
    customer: PublicOrderCustomerIn
    items: list[PublicOrderItemIn]
    telegram_init_data: str | None = None


class PublicCartAddIn(Schema):
    variant_id: int
    quantity: int = 1
    currency: str = ""


class PublicCartQtyIn(Schema):
    quantity: int


class PublicCartCoverOut(Schema):
    url: str
    alt: str = ""
    variants: dict[str, str] | None = None


class PublicCartLineSnapshotOut(Schema):
    """Frozen catalog fields (hybrid cart — used when line is unavailable)."""

    product_slug: str = ""
    sku: str = ""
    name: str = ""
    category_name: str = ""
    cover: PublicCartCoverOut | None = None
    captured_at: str | None = None


class PublicCartLineOut(Schema):
    id: int
    quantity: int
    variant_id: int
    sku: str
    unavailable: bool
    product_linkable: bool
    name: str
    snapshot: PublicCartLineSnapshotOut | None = None


class PublicCheckoutShippingIn(Schema):
    full_name: str
    phone: str
    email: str = ""
    country: str = "UZ"
    city: str = ""
    line1: str = ""
    line2: str = ""
    delivery_method: str = ""
    lat: float | None = None
    lng: float | None = None
    apartment: str = ""
    entrance: str = ""
    floor: str = ""
    intercom_code: str = ""
    courier_comment: str = ""
    region_code: str = ""
    region_name: str = ""
    city_code: str = ""
    city_name: str = ""
    district_code: str = ""
    district_name: str = ""
    branch_code: str = ""
    branch_name: str = ""
    branch_address: str = ""


class PublicCheckoutIn(Schema):
    idempotency_key: str = ""
    currency: str | None = None
    shipping: PublicCheckoutShippingIn | None = None
    telegram_init_data: str | None = None


class PublicCheckoutPayIn(Schema):
    idempotency_key: str
    currency: str | None = None
    shipping: PublicCheckoutShippingIn | None = None
    method: str
    telegram_init_data: str | None = None


class PublicActivityEventIn(Schema):
    type: str
    at: str | None = None
    product_slug: str | None = None
    category_slug: str | None = None
    quantity: int | None = None


class PublicTelegramAuthIn(Schema):
    timezone: str | None = None
    locale: str | None = None


class PublicActivityEventsIn(Schema):
    client_session_id: str
    events: list[PublicActivityEventIn]
    telegram_init_data: str | None = None


def _no_store_json(data: dict, *, status: int = 200) -> JsonResponse:
    response = JsonResponse(data, status=status)
    response["Cache-Control"] = "no-store"
    return response


def _public_json(data: dict, *, status: int = 200, max_age: int = 60) -> JsonResponse:
    response = JsonResponse(data, status=status)
    response["Cache-Control"] = f"public, max-age={max_age}"
    return response


def _client_ip_from_request(request: HttpRequest) -> str:
    forwarded = (request.META.get("HTTP_X_FORWARDED_FOR") or "").strip()
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    return str(request.META.get("REMOTE_ADDR") or "")[:64]


def _device_fp_from_request(request: HttpRequest) -> str:
    return device_fp_from_request(request)


def _cart_session_from_request(request: HttpRequest, store_id: int) -> str:
    return (request.COOKIES.get(cart_cookie_name(store_id), "") or "").strip()


def _with_cart_cookie(response: JsonResponse, store_id: int, session_key: str) -> JsonResponse:
    from django.conf import settings

    secure = bool(getattr(settings, "SESSION_COOKIE_SECURE", False))
    response.set_cookie(
        cart_cookie_name(store_id),
        session_key,
        max_age=CART_TTL_SEC,
        httponly=True,
        samesite="Lax",
        secure=secure,
        path="/",
    )
    return response


def _cart_json(data: dict, *, store_id: int, session_key: str, status: int = 200) -> JsonResponse:
    return _with_cart_cookie(_no_store_json(data, status=status), store_id, session_key)


def _require_auth_user(request: HttpRequest):
    from .identity import touch_last_seen

    token = extract_access_token(request)
    user = get_user_from_access(token)
    if user is None:
        raise ClientError("AUTH_REQUIRED", "Authentication required", 401)
    if not user.is_active:
        raise ClientError("USER_BLOCKED", "User is blocked", 403)
    enforce_client_access(user=user, path=request.path, method=request.method)
    touch_last_seen(user_id=user.id)
    return user


@router.get("/health")
def health(request: HttpRequest):
    return {"status": "ok", "service": "Console"}


@router.get("/public/config")
def get_public_config(request: HttpRequest):
    return _public_json(public_config(), max_age=60)


@router.get("/public/store/{slug}")
def get_public_store(request: HttpRequest, slug: str):
    return _public_json(get_public_storefront(slug), max_age=60)


@router.get("/public/store/{slug}/products/{product_id}")
def get_public_store_product(request: HttpRequest, slug: str, product_id: int):
    return _public_json(get_public_product(slug, product_id), max_age=30)


@router.get("/public/store/{slug}/products")
def list_public_store_products(
    request: HttpRequest,
    slug: str,
    q: str | None = None,
    category_id: int | None = None,
    page: int = 1,
    page_size: int = 20,
):
    return _public_json(
        list_public_products(
            slug,
            q=q,
            category_id=category_id,
            page=page,
            page_size=page_size,
        ),
        max_age=30,
    )


@router.post("/public/store/{slug}/orders")
def create_public_store_order(request: HttpRequest, slug: str, body: PublicOrderCreateIn):
    from .exceptions import ClientError

    raise ClientError(
        "PAYMENT_REQUIRED",
        "Order cannot be created without completed payment",
        422,
    )


@router.get("/public/store/{slug}/orders/{number}")
def get_public_store_order(request: HttpRequest, slug: str, number: str, phone: str | None = None):
    _gate_store_customer(request, slug, mode="read")
    init_data = (request.headers.get("X-Telegram-Init-Data") or "").strip() or None
    return _no_store_json(
        get_public_order(slug, number, phone=phone, telegram_init_data=init_data)
    )


@router.get("/public/store/{slug}/orders")
def list_public_store_orders(
    request: HttpRequest,
    slug: str,
    phone: str | None = None,
    page: int = 1,
    page_size: int = 10,
    scope: str = "all",
):
    _gate_store_customer(request, slug, mode="read")
    init_data = (request.headers.get("X-Telegram-Init-Data") or "").strip() or None
    # NikoVella market: Telegram identity (+ optional phone guest lookup) with page/scope.
    return _no_store_json(
        list_market_customer_orders(
            slug,
            telegram_init_data=init_data,
            phone=phone,
            page=page,
            page_size=page_size,
            scope=scope,
        )
    )


# --- NikoVella-compatible store-scoped market mirrors ---------------------


@router.get("/public/store/{slug}/config")
def get_public_store_cfg(request: HttpRequest, slug: str, locale: str | None = None):
    return _public_json(get_public_store_config(slug, locale=locale), max_age=60)


@router.get("/public/store/{slug}/me")
def public_store_me(request: HttpRequest, slug: str, locale: str | None = None):
    init_data = (request.headers.get("X-Telegram-Init-Data") or "").strip() or None
    lang = locale or (request.headers.get("X-Locale") or "").strip() or None
    return _no_store_json(get_public_store_me(slug, telegram_init_data=init_data, locale=lang))


@router.get("/public/store/{slug}/me/channel-subscription")
def public_store_channel_subscription(request: HttpRequest, slug: str):
    return _no_store_json(get_public_channel_subscription(slug))


@router.post("/public/store/{slug}/me/phone/request")
def public_store_phone_request(request: HttpRequest, slug: str, body: PublicPhoneOtpRequestIn):
    init_data = _telegram_init_from_request(request)
    locale = (request.headers.get("X-Locale") or "en").strip()[:8] or "en"
    return _no_store_json(
        request_customer_phone_otp(
            slug,
            telegram_init_data=init_data,
            phone=body.phone,
            device_fp=_device_fp_from_request(request),
            client_ip=_client_ip_from_request(request),
            locale=locale,
        )
    )


@router.post("/public/store/{slug}/me/phone/confirm")
def public_store_phone_confirm(request: HttpRequest, slug: str, body: PublicPhoneOtpConfirmIn):
    init_data = _telegram_init_from_request(request)
    locale = (request.headers.get("X-Locale") or "en").strip()[:8] or "en"
    return _no_store_json(
        confirm_customer_phone_otp(
            slug,
            telegram_init_data=init_data,
            code=body.code,
            device_fp=_device_fp_from_request(request),
            locale=locale,
        )
    )


@router.post("/public/store/{slug}/auth/telegram")
def public_store_auth_telegram(request: HttpRequest, slug: str, body: PublicTelegramAuthIn):
    init_data = (request.headers.get("X-Telegram-Init-Data") or "").strip() or None
    return _no_store_json(
        login_public_store_telegram(
            slug,
            telegram_init_data=init_data,
            locale=body.locale,
            timezone_name=body.timezone,
        )
    )


@router.get("/public/store/{slug}/catalog/nav")
def public_catalog_nav(request: HttpRequest, slug: str):
    _gate_store_customer(request, slug, mode="read")
    return _public_json(get_public_catalog_nav(slug), max_age=60)


@router.get("/public/store/{slug}/catalog/search-meta")
def public_catalog_search_meta(request: HttpRequest, slug: str):
    _gate_store_customer(request, slug, mode="read")
    return _public_json(get_public_search_meta(slug), max_age=60)


@router.get("/public/store/{slug}/catalog/banners")
def public_catalog_banners(request: HttpRequest, slug: str, placement: str = ""):
    _gate_store_customer(request, slug, mode="read")
    return _public_json({"items": list_public_banners(slug, placement=placement)}, max_age=60)


@router.get("/public/store/{slug}/catalog/products")
def public_catalog_products(
    request: HttpRequest,
    slug: str,
    q: str | None = None,
    category: str | None = None,
    category_id: int | None = None,
    sort: str | None = None,
    color: str | None = None,
    size: str | None = None,
    in_stock: bool = False,
    page: int = 1,
    page_size: int = 24,
):
    _gate_store_customer(request, slug, mode="read")
    return _public_json(
        list_public_catalog_products(
            slug,
            q=q,
            category=category,
            category_id=category_id,
            sort=sort,
            color=color,
            size=size,
            in_stock=in_stock,
            page=page,
            page_size=page_size,
        ),
        max_age=30,
    )


@router.get("/public/store/{slug}/catalog/products/by-slugs")
def public_catalog_products_by_slugs(
    request: HttpRequest,
    slug: str,
    slugs: str = "",
    limit: int = 12,
):
    """Must stay above `/catalog/products/{key}` so `by-slugs` is not captured as a key."""
    _gate_store_customer(request, slug, mode="read")
    slug_list = [part.strip() for part in (slugs or "").split(",") if part.strip()]
    return _public_json(
        list_public_products_by_slugs(slug, slugs=slug_list, limit=limit),
        max_age=30,
    )


@router.get("/public/store/{slug}/catalog/products/{key}/related")
def public_catalog_product_related(
    request: HttpRequest,
    slug: str,
    key: str,
    limit: int = 4,
):
    _gate_store_customer(request, slug, mode="read")
    return _public_json(list_public_related_products(slug, key, limit=limit), max_age=30)


@router.get("/public/store/{slug}/catalog/products/{key}")
def public_catalog_product(request: HttpRequest, slug: str, key: str):
    _gate_store_customer(request, slug, mode="read")
    return _public_json(get_public_catalog_product(slug, key), max_age=30)


def _telegram_init_from_request(request: HttpRequest) -> str:
    return (request.headers.get("X-Telegram-Init-Data") or "").strip()


def _gate_store_customer(
    request: HttpRequest,
    slug: str,
    *,
    mode: Literal["any", "read", "mutate"],
) -> None:
    from .store_customer_access import gate_public_store_customer

    init = _telegram_init_from_request(request)
    if init:
        gate_public_store_customer(slug, init, mode=mode)


@router.get("/public/store/{slug}/cart")
def public_cart_get(request: HttpRequest, slug: str):
    _gate_store_customer(request, slug, mode="read")
    store = resolve_public_store(slug)
    payload, session_key = get_public_cart(
        slug,
        session_key=_cart_session_from_request(request, store.id),
        telegram_init_data=_telegram_init_from_request(request),
    )
    return _cart_json(payload, store_id=store.id, session_key=session_key)


@router.post("/public/store/{slug}/cart/items")
def public_cart_add(request: HttpRequest, slug: str, body: PublicCartAddIn):
    store = resolve_public_store(slug)
    payload, session_key = add_public_cart_item(
        slug,
        session_key=_cart_session_from_request(request, store.id),
        variant_id=body.variant_id,
        quantity=body.quantity,
        currency=body.currency or None,
        telegram_init_data=_telegram_init_from_request(request),
    )
    return _cart_json(payload, store_id=store.id, session_key=session_key)


@router.patch("/public/store/{slug}/cart/items/{item_id}")
def public_cart_patch(request: HttpRequest, slug: str, item_id: int, body: PublicCartQtyIn):
    store = resolve_public_store(slug)
    payload, session_key = set_public_cart_item_quantity(
        slug,
        session_key=_cart_session_from_request(request, store.id),
        item_id=item_id,
        quantity=body.quantity,
        telegram_init_data=_telegram_init_from_request(request),
    )
    return _cart_json(payload, store_id=store.id, session_key=session_key)


@router.delete("/public/store/{slug}/cart")
def public_cart_delete(request: HttpRequest, slug: str):
    store = resolve_public_store(slug)
    payload, session_key = clear_public_cart(
        slug,
        session_key=_cart_session_from_request(request, store.id),
        telegram_init_data=_telegram_init_from_request(request),
    )
    return _cart_json(payload, store_id=store.id, session_key=session_key)


@router.post("/public/store/{slug}/activity/events")
def public_activity_events(request: HttpRequest, slug: str, body: PublicActivityEventsIn):
    from . import customer_tracking_services

    store = resolve_public_store(slug)
    init_data = (body.telegram_init_data or "").strip() or _telegram_init_from_request(request)
    customer = customer_tracking_services.resolve_customer_for_activity(
        store,
        telegram_init_data=init_data or None,
    )
    from .customer_geo import location_from_http_request

    payload = customer_tracking_services.ingest_public_activity_events(
        store,
        client_session_id=body.client_session_id,
        events=[row.model_dump() for row in body.events],
        customer=customer,
        ip=_client_ip_from_request(request),
        ua=str(request.META.get("HTTP_USER_AGENT") or "")[:512],
        location=location_from_http_request(request),
    )
    return _no_store_json(payload)


@router.post("/public/store/{slug}/checkout")
def public_checkout(request: HttpRequest, slug: str, body: PublicCheckoutIn):
    store = resolve_public_store(slug)
    shipping = body.shipping.model_dump() if body.shipping is not None else None
    init_data = (body.telegram_init_data or "").strip() or _telegram_init_from_request(request)
    payload, session_key = checkout_public_cart(
        slug,
        session_key=_cart_session_from_request(request, store.id),
        shipping=shipping,
        idempotency_key=body.idempotency_key,
        telegram_init_data=init_data or None,
        currency=body.currency,
    )
    return _cart_json(payload, store_id=store.id, session_key=session_key, status=201)


@router.post("/public/store/{slug}/checkout/card")
def public_checkout_card(request: HttpRequest, slug: str, body: PublicCheckoutIn):
    from .storefront_payment_services import start_storefront_card_checkout

    store = resolve_public_store(slug)
    shipping = body.shipping.model_dump() if body.shipping is not None else None
    init_data = (body.telegram_init_data or "").strip() or _telegram_init_from_request(request)
    payload, session_key = start_storefront_card_checkout(
        slug,
        session_key=_cart_session_from_request(request, store.id),
        shipping=shipping,
        idempotency_key=body.idempotency_key,
        telegram_init_data=init_data or None,
        currency=body.currency,
    )
    return _cart_json(payload, store_id=store.id, session_key=session_key)


@router.get("/public/store/{slug}/checkout/card/{payment_id}")
def public_checkout_card_get(request: HttpRequest, slug: str, payment_id: str):
    from .storefront_payment_services import get_storefront_card_checkout

    return _no_store_json(get_storefront_card_checkout(slug, payment_id))


@router.post("/public/store/{slug}/checkout/card/{payment_id}/confirm")
def public_checkout_card_confirm(request: HttpRequest, slug: str, payment_id: str):
    from .storefront_payment_services import confirm_storefront_card_checkout

    init_data = _telegram_init_from_request(request)
    upload = request.FILES.get("receipt")
    payload = confirm_storefront_card_checkout(
        slug,
        payment_id,
        receipt_upload=upload,
        telegram_init_data=init_data or None,
    )
    return _no_store_json(payload, status=201)


@router.post("/public/store/{slug}/checkout/pay")
def public_checkout_pay(request: HttpRequest, slug: str, body: PublicCheckoutPayIn):
    from .storefront_payment_services import start_storefront_checkout_payment

    store = resolve_public_store(slug)
    shipping = body.shipping.model_dump() if body.shipping is not None else None
    init_data = (body.telegram_init_data or "").strip() or _telegram_init_from_request(request)
    payload, session_key = start_storefront_checkout_payment(
        slug,
        session_key=_cart_session_from_request(request, store.id),
        shipping=shipping,
        idempotency_key=body.idempotency_key,
        method=body.method,
        telegram_init_data=init_data or None,
        currency=body.currency,
    )
    return _cart_json(payload, store_id=store.id, session_key=session_key, status=201)


@router.get("/public/store/{slug}/payments/{payment_id}")
def public_payment_get(request: HttpRequest, slug: str, payment_id: str):
    _gate_store_customer(request, slug, mode="read")
    from .storefront_payment_services import get_storefront_payment

    return _no_store_json(get_storefront_payment(slug, payment_id))


@router.post("/public/payments/inpay/webhook")
def public_payments_inpay_webhook(request: HttpRequest):
    """InPay settlement for storefront checkout payments."""
    import json

    from .payment_methods import inpay_configured, resolve_inpay_webhook_secret
    from .providers import inpay
    from .storefront_payment_services import settle_storefront_payment_by_ref

    raw = request.body.decode("utf-8", errors="replace")
    try:
        data = json.loads(raw) if raw else {}
    except json.JSONDecodeError:
        return JsonResponse({"ok": False, "detail": "invalid json"}, status=400)
    if not isinstance(data, dict):
        return JsonResponse({"ok": False, "detail": "invalid payload"}, status=400)
    if not inpay_configured():
        return JsonResponse({"ok": False}, status=503)

    secret = resolve_inpay_webhook_secret()
    if not secret:
        return JsonResponse({"ok": False, "detail": "webhook secret required"}, status=503)
    header_sig = (
        request.headers.get("X-Inpay-Signature")
        or request.headers.get("X-Signature")
        or request.headers.get("X-Hub-Signature-256")
        or ""
    )
    if not inpay.verify_webhook_signature(raw, header_sig, payload=data):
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

    payment = None
    for candidate in (provider_ref, our_id):
        if not candidate:
            continue
        payment = settle_storefront_payment_by_ref(
            candidate,
            metadata={"inpay_webhook": data, "inpay_webhook_verified": True},
        )
        if payment is not None:
            break
    if payment is None:
        return JsonResponse({"ok": True, "matched": False})
    return JsonResponse(
        {
            "ok": True,
            "payment_id": str(payment.id),
            "order_id": payment.order_id,
        }
    )


def _request_locale(request: HttpRequest) -> str:
    raw = (request.headers.get("X-Locale") or request.headers.get("Accept-Language") or "ru").strip()
    code = raw.split(",")[0].strip().lower()[:2]
    if code in {"en", "ru", "uz"}:
        return code
    return "ru"


@router.get("/public/store/{slug}/delivery/places/suggest")
def public_delivery_places_suggest(
    request: HttpRequest,
    slug: str,
    q: str = "",
    results: int = 8,
    lat: float | None = None,
    lng: float | None = None,
):
    """Yandex Geosuggest proxy (server key) — Tashkent bbox only."""
    from django.core.cache import cache

    from .yandex_places import suggest_places

    _ = resolve_public_store(slug)
    locale = _request_locale(request)
    text = (q or "").strip()
    limit = max(1, min(int(results or 8), 10))
    if len(text) < 2:
        return {"items": []}
    ull_key = ""
    if lat is not None and lng is not None:
        ull_key = f":{round(float(lat), 3)}:{round(float(lng), 3)}"
    digest = hashlib.sha256(f"{text.casefold()}:{limit}{ull_key}".encode()).hexdigest()[:32]
    cache_key = f"places:suggest:v2:{locale}:{digest}"
    cached = cache.get(cache_key)
    if cached is not None:
        return {"items": cached}
    items = suggest_places(
        query=text,
        locale=locale,
        results=limit,
        ull_lat=lat,
        ull_lng=lng,
    )
    cache.set(cache_key, items, timeout=600)
    return {"items": items}


@router.get("/public/store/{slug}/delivery/places/geocode")
def public_delivery_places_geocode(
    request: HttpRequest,
    slug: str,
    q: str = "",
    uri: str = "",
):
    """Yandex Geocoder proxy (server key) — suggest uri and/or address text → lat/lng."""
    from django.core.cache import cache

    from .yandex_places import geocode_place

    _ = resolve_public_store(slug)
    locale = _request_locale(request)
    uri_value = (uri or "").strip()
    q_value = (q or "").strip()
    if not uri_value and not q_value:
        raise ClientError("PLACE_NOT_FOUND", "Place not found", 404)
    digest = hashlib.sha256(f"{uri_value.casefold()}:{q_value.casefold()}".encode()).hexdigest()[:32]
    cache_key = f"places:geocode:v3:{locale}:{digest}"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached
    hit = geocode_place(query=q_value, uri=uri_value, locale=locale)
    if hit is None:
        raise ClientError("PLACE_NOT_FOUND", "Place not found", 404)
    cache.set(cache_key, hit, timeout=1800)
    return hit


@router.post("/auth/register")
def auth_register(request: HttpRequest, body: RegisterIn):
    """Start registration: store pending payload + send OTP (no account yet)."""
    return _no_store_json(
        start_registration(
            first_name=body.first_name,
            last_name=body.last_name,
            phone=body.phone,
            password=body.password,
            store_name=body.store_name,
            locale=body.locale,
            client_ip=_client_ip_from_request(request),
            device_fp=_device_fp_from_request(request),
        )
    )


@router.post("/auth/register/verify")
def auth_register_verify(request: HttpRequest, body: RegisterVerifyIn):
    """Confirm OTP → create account + set auth cookies."""
    _user, _store, _membership, access, refresh, payload, session = verify_registration(
        phone=body.phone,
        code=body.code,
        device_fp=_device_fp_from_request(request),
    )
    response = _no_store_json(payload, status=201)
    set_auth_cookies(response, access=access, refresh=refresh)
    set_session_cookie(response, session)
    return response


@router.post("/auth/register/resend")
def auth_register_resend(request: HttpRequest, body: RegisterResendIn):
    return _no_store_json(
        resend_registration_otp(
            phone=body.phone,
            client_ip=_client_ip_from_request(request),
            device_fp=_device_fp_from_request(request),
        )
    )


@router.post("/auth/password/forgot")
def auth_password_forgot(request: HttpRequest, body: PasswordForgotIn):
    return _no_store_json(
        request_password_reset(
            phone=body.phone,
            client_ip=_client_ip_from_request(request),
            device_fp=_device_fp_from_request(request),
        )
    )


@router.post("/auth/password/forgot/verify")
def auth_password_forgot_verify(request: HttpRequest, body: PasswordForgotVerifyIn):
    return _no_store_json(
        verify_password_reset_otp(
            phone=body.phone,
            code=body.code,
            device_fp=_device_fp_from_request(request),
        )
    )


@router.post("/auth/password/reset")
def auth_password_reset(request: HttpRequest, body: PasswordResetIn):
    return _no_store_json(
        reset_password_with_token(
            reset_token=body.reset_token,
            new_password=body.new_password,
            device_fp=_device_fp_from_request(request),
        )
    )


@router.post("/auth/login")
def auth_login(request: HttpRequest, body: LoginIn):
    _user, _store, _membership, access, refresh, payload, session = login_user(
        phone=body.phone,
        password=body.password,
    )
    response = _no_store_json(payload)
    set_auth_cookies(response, access=access, refresh=refresh)
    set_session_cookie(response, session)
    return response


@router.post("/auth/refresh")
def auth_refresh(request: HttpRequest):
    refresh_token = request.COOKIES.get(REFRESH_COOKIE, "")
    if not refresh_token:
        raise ClientError("AUTH_REQUIRED", "Authentication required", 401)
    _user, _store, _membership, access, refresh, session = refresh_session(refresh_token=refresh_token)
    response = _no_store_json({"ok": True})
    set_auth_cookies(response, access=access, refresh=refresh)
    set_session_cookie(response, session)
    return response


@router.post("/auth/logout")
def auth_logout(request: HttpRequest):
    refresh_token = request.COOKIES.get(REFRESH_COOKIE, "")
    if refresh_token:
        revoke_refresh_token(refresh_token)
    response = _no_store_json({"ok": True})
    clear_auth_cookies(response)
    return response


@router.get("/auth/session")
def auth_session(request: HttpRequest):
    token = extract_access_token(request)
    user = get_user_from_access(token)
    return _no_store_json(auth_session_payload(user))


@router.get("/me")
def me(request: HttpRequest, view: MeViewParam = "shell"):
    user = _require_auth_user(request)
    if view not in {"shell", "settings"}:
        raise ClientError("VALIDATION_ERROR", "Invalid view", 422)
    return _no_store_json(me_payload(user, view=view))


@router.patch("/me")
def me_patch(request: HttpRequest, body: MePatchIn):
    user = _require_auth_user(request)
    return _no_store_json(
        patch_me(
            user,
            first_name=body.first_name,
            last_name=body.last_name,
            photo_url=body.photo_url,
            photo_media_id=body.photo_media_id,
            locale=body.locale,
            timezone_name=body.timezone,
        )
    )


@router.post("/me/password")
def me_change_password(request: HttpRequest, body: ChangePasswordIn):
    user = _require_auth_user(request)
    return _no_store_json(
        change_password(
            user,
            current_password=body.current_password,
            new_password=body.new_password,
        )
    )


@router.patch("/me/notification-prefs")
def me_notification_prefs_patch(request: HttpRequest, body: NotificationPrefsPatchIn):
    user = _require_auth_user(request)
    return _no_store_json(patch_notification_prefs(user, body.model_dump(exclude_unset=True)))


@router.post("/me/nav-seen")
def me_nav_seen(request: HttpRequest, body: NavSeenIn):
    user = _require_auth_user(request)
    return _no_store_json(mark_user_nav_seen(user, section=body.section))


@router.get("/stores")
def stores_list(request: HttpRequest):
    user = _require_auth_user(request)
    return _no_store_json(list_stores_for_user(user))


@router.post("/stores/select")
def stores_select(request: HttpRequest, body: SelectStoreIn):
    user = _require_auth_user(request)
    payload, session, _permissions, access, refresh = select_store(user=user, store_id=body.store_id)
    response = _no_store_json(payload)
    set_auth_cookies(response, access=access, refresh=refresh)
    set_session_cookie(response, session)
    return response


@router.patch("/stores/current")
def stores_current_patch(request: HttpRequest, body: CurrentStorePatchIn):
    user = _require_auth_user(request)
    return _no_store_json(
        patch_current_store(
            user,
            name=body.name,
            description=body.description,
        )
    )


@router.post("/stores/setup")
def stores_setup(request: HttpRequest, body: StoreSetupIn):
    user, store, _membership = require_store_user(request, require_active_plan=True)
    return _no_store_json(
        complete_store_setup(
            store,
            user_id=user.id,
            name=body.name,
            description=body.description,
            bot_token=body.bot_token,
            bot_username=body.bot_username,
        )
    )


@router.put("/stores/payment-method")
def stores_payment_method(request: HttpRequest, body: StorePaymentMethodIn):
    user, store, _membership = require_store_user(request, require_active_plan=True)
    return _no_store_json(
        save_store_payment_method(
            store,
            user_id=user.id,
            card_number=body.card_number,
            holder_first_name=body.holder_first_name,
            holder_last_name=body.holder_last_name,
        )
    )


@router.post("/stores/payment-method/reveal")
def stores_payment_method_reveal(request: HttpRequest):
    user, store, membership = require_store_user(request, require_active_plan=True)
    return _no_store_json(
        reveal_store_payment_method(store, user=user, membership=membership)
    )


@router.patch("/stores/notify")
def stores_notify_patch(request: HttpRequest, body: StoreNotifyIn):
    user, store, _membership = require_store_user(request, require_active_plan=False)
    return _no_store_json(
        update_store_notify_telegram(
            store,
            notify_telegram=body.notify_telegram,
            user_id=user.id,
        )
    )


@router.post("/stores/notify/verify")
def stores_notify_verify(request: HttpRequest, body: StoreNotifyIn):
    _user, store, _membership = require_store_user(request, require_active_plan=False)
    return _no_store_json(
        verify_store_notify_telegram(
            store,
            notify_telegram=body.notify_telegram,
        )
    )


@router.put("/stores/delivery")
def stores_delivery(request: HttpRequest, body: StoreDeliveryIn):
    user, store, _membership = require_store_user(request, require_active_plan=True)
    return _no_store_json(
        save_store_delivery_settings(
            store,
            user_id=user.id,
            free=body.free,
            price=body.price,
        )
    )


api.add_router("", router)
api.add_router("", catalog_router)
api.add_router("", orders_router)
api.add_router("", analytics_router)
api.add_router("", billing_router)
api.add_router("", notifications_router)
api.add_router("", platform_router)
api.add_router("/ops", ops_router)
api.add_router("/internal/partners", partner_admin_router)


@api.exception_handler(ClientError)
def client_error_handler(request, exc: ClientError):
    response = api.create_response(
        request,
        {"detail": exc.detail, "code": exc.code},
        status=exc.status_code,
    )
    for header, value in (getattr(exc, "headers", None) or {}).items():
        response[header] = value
    return response


@api.exception_handler(NinjaValidationError)
def validation_error_handler(request, exc: NinjaValidationError):
    return api.create_response(
        request,
        {"detail": "Invalid request", "code": "VALIDATION_ERROR"},
        status=422,
    )
