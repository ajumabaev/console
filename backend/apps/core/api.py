from __future__ import annotations

import logging
from typing import Literal

from django.http import HttpRequest, JsonResponse
from ninja import NinjaAPI, Router, Schema
from ninja.errors import ValidationError as NinjaValidationError

from .access import enforce_client_access
from .api_analytics import router as analytics_router
from .api_billing import router as billing_router
from .api_bot import router as bot_router
from .api_catalog import router as catalog_router
from .api_notifications import router as notifications_router
from .api_orders import router as orders_router
from .api_webhooks import router as webhooks_router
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
    get_public_order,
    get_public_product,
    get_public_search_meta,
    get_public_store_config,
    get_public_storefront,
    list_public_banners,
    list_public_catalog_products,
    list_public_orders,
    list_public_products,
    list_public_related_products,
    place_public_order,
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
from .store_notify_services import update_store_notify_telegram, verify_store_notify_telegram
from .store_payment_services import save_store_payment_method
from .store_setup_services import complete_store_setup

api = NinjaAPI(title="StoreBox API", csrf=False)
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


class PublicCheckoutShippingIn(Schema):
    full_name: str
    phone: str
    email: str = ""
    country: str = "UZ"
    city: str = ""
    line1: str = ""
    line2: str = ""
    delivery_method: str = ""


class PublicCheckoutIn(Schema):
    idempotency_key: str = ""
    currency: str | None = None
    shipping: PublicCheckoutShippingIn | None = None
    telegram_init_data: str | None = None


class PublicActivityEventIn(Schema):
    type: str
    at: str | None = None
    product_slug: str | None = None
    category_slug: str | None = None
    quantity: int | None = None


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
    return {"status": "ok", "service": "StoreBox"}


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
    payload = place_public_order(
        slug,
        customer=body.customer.model_dump(),
        items=[item.model_dump() for item in body.items],
        telegram_init_data=body.telegram_init_data,
    )
    return _no_store_json(payload, status=201)


@router.get("/public/store/{slug}/orders/{number}")
def get_public_store_order(request: HttpRequest, slug: str, number: str, phone: str | None = None):
    return _no_store_json(get_public_order(slug, number, phone=phone))


@router.get("/public/store/{slug}/orders")
def list_public_store_orders(request: HttpRequest, slug: str, phone: str | None = None):
    return _no_store_json(list_public_orders(slug, phone=phone))


# --- NikoVella-compatible store-scoped market mirrors ---------------------


@router.get("/public/store/{slug}/config")
def get_public_store_cfg(request: HttpRequest, slug: str, locale: str | None = None):
    return _public_json(get_public_store_config(slug, locale=locale), max_age=60)


@router.get("/public/store/{slug}/catalog/nav")
def public_catalog_nav(request: HttpRequest, slug: str):
    return _public_json(get_public_catalog_nav(slug), max_age=60)


@router.get("/public/store/{slug}/catalog/search-meta")
def public_catalog_search_meta(request: HttpRequest, slug: str):
    return _public_json(get_public_search_meta(slug), max_age=60)


@router.get("/public/store/{slug}/catalog/banners")
def public_catalog_banners(request: HttpRequest, slug: str, placement: str = ""):
    return _public_json({"items": list_public_banners(slug, placement=placement)}, max_age=60)


@router.get("/public/store/{slug}/catalog/products")
def public_catalog_products(
    request: HttpRequest,
    slug: str,
    q: str | None = None,
    category: str | None = None,
    category_id: int | None = None,
    sort: str | None = None,
    page: int = 1,
    page_size: int = 24,
):
    return _public_json(
        list_public_catalog_products(
            slug,
            q=q,
            category=category,
            category_id=category_id,
            sort=sort,
            page=page,
            page_size=page_size,
        ),
        max_age=30,
    )


@router.get("/public/store/{slug}/catalog/products/{key}/related")
def public_catalog_product_related(
    request: HttpRequest,
    slug: str,
    key: str,
    limit: int = 4,
):
    return _public_json(list_public_related_products(slug, key, limit=limit), max_age=30)


@router.get("/public/store/{slug}/catalog/products/{key}")
def public_catalog_product(request: HttpRequest, slug: str, key: str):
    return _public_json(get_public_catalog_product(slug, key), max_age=30)


@router.get("/public/store/{slug}/cart")
def public_cart_get(request: HttpRequest, slug: str):
    store = resolve_public_store(slug)
    payload, session_key = get_public_cart(
        slug,
        session_key=_cart_session_from_request(request, store.id),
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
    )
    return _cart_json(payload, store_id=store.id, session_key=session_key)


@router.delete("/public/store/{slug}/cart")
def public_cart_delete(request: HttpRequest, slug: str):
    store = resolve_public_store(slug)
    payload, session_key = clear_public_cart(
        slug,
        session_key=_cart_session_from_request(request, store.id),
    )
    return _cart_json(payload, store_id=store.id, session_key=session_key)


@router.post("/public/store/{slug}/activity/events")
def public_activity_events(request: HttpRequest, slug: str, body: PublicActivityEventsIn):
    from . import customer_tracking_services

    store = resolve_public_store(slug)
    customer = customer_tracking_services.resolve_customer_for_activity(
        store,
        telegram_init_data=body.telegram_init_data,
    )
    payload = customer_tracking_services.ingest_public_activity_events(
        store,
        client_session_id=body.client_session_id,
        events=[row.model_dump() for row in body.events],
        customer=customer,
        ip=_client_ip_from_request(request),
        ua=str(request.META.get("HTTP_USER_AGENT") or "")[:512],
    )
    return _no_store_json(payload)


@router.post("/public/store/{slug}/checkout")
def public_checkout(request: HttpRequest, slug: str, body: PublicCheckoutIn):
    store = resolve_public_store(slug)
    shipping = body.shipping.model_dump() if body.shipping is not None else None
    payload, session_key = checkout_public_cart(
        slug,
        session_key=_cart_session_from_request(request, store.id),
        shipping=shipping,
        idempotency_key=body.idempotency_key,
        telegram_init_data=body.telegram_init_data,
        currency=body.currency,
    )
    return _cart_json(payload, store_id=store.id, session_key=session_key, status=201)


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
        )
    )


@router.post("/auth/register/verify")
def auth_register_verify(request: HttpRequest, body: RegisterVerifyIn):
    """Confirm OTP → create account + set auth cookies."""
    _user, _store, _membership, access, refresh, payload, session = verify_registration(
        phone=body.phone,
        code=body.code,
    )
    response = _no_store_json(payload, status=201)
    set_auth_cookies(response, access=access, refresh=refresh)
    set_session_cookie(response, session)
    return response


@router.post("/auth/register/resend")
def auth_register_resend(request: HttpRequest, body: RegisterResendIn):
    return _no_store_json(resend_registration_otp(phone=body.phone))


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


@router.patch("/stores/notify")
def stores_notify_patch(request: HttpRequest, body: StoreNotifyIn):
    user, store, _membership = require_store_user(request, require_active_plan=True)
    return _no_store_json(
        update_store_notify_telegram(
            store,
            notify_telegram=body.notify_telegram,
            user_id=user.id,
        )
    )


@router.post("/stores/notify/verify")
def stores_notify_verify(request: HttpRequest, body: StoreNotifyIn):
    _user, store, _membership = require_store_user(request, require_active_plan=True)
    return _no_store_json(
        verify_store_notify_telegram(
            store,
            notify_telegram=body.notify_telegram,
        )
    )


api.add_router("", router)
api.add_router("", catalog_router)
api.add_router("", orders_router)
api.add_router("", bot_router)
api.add_router("", analytics_router)
api.add_router("", billing_router)
api.add_router("", notifications_router)
api.add_router("", webhooks_router)


@api.exception_handler(ClientError)
def client_error_handler(request, exc: ClientError):
    return api.create_response(
        request,
        {"detail": exc.detail, "code": exc.code},
        status=exc.status_code,
    )


@api.exception_handler(NinjaValidationError)
def validation_error_handler(request, exc: NinjaValidationError):
    return api.create_response(
        request,
        {"detail": "Invalid request", "code": "VALIDATION_ERROR"},
        status=422,
    )
