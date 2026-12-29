"""Ops panel routes. The browser never sees StarPay or Bitz tokens."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor

from django.http import HttpResponse, StreamingHttpResponse
from ninja import Router, Schema

from .exceptions import ClientError
from .jwt_auth import extract_access_token
from .models import User
from .ops_events import acquire_browser_slot, iter_ops_browser_stream, release_browser_slot
from .ops_proxy import ACTIONS, combined_stats, fetch_project, fetch_project_raw, record_audit, assert_project
from .ops_settings import (
    check_account,
    check_notify,
    confirm_code,
    confirm_password,
    fragment_check,
    fragment_login,
    fragment_logout,
    logout_account,
    read_settings,
    remove_account,
    require_owner,
    save_accounts,
    save_notify,
    save_payment,
    save_payment_brand,
    save_wallet,
    send_code,
    set_monitor,
)
from .services import get_user_from_access

router = Router()


class FreezeIn(Schema):
    reason: str = ""


def require_ops_user(request) -> User:
    user = get_user_from_access(extract_access_token(request))
    if user is None or not user.is_active or user.account_frozen:
        raise ClientError("AUTH_REQUIRED", "Authentication required", 401)
    if not user.ops_role:
        raise ClientError("OPS_FORBIDDEN", "Ops access is not allowed", 403)
    return user


class PaymentIn(Schema):
    card_number: str
    holder_first_name: str
    holder_last_name: str
    brand: str = ""


class PaymentBrandIn(Schema):
    brand: str = "humo"


class NotifyIn(Schema):
    notify_telegram: str = ""


class WalletIn(Schema):
    clear: bool = False
    mnemonic: str = ""
    version: str = ""
    address: str = ""


class AccountIn(Schema):
    phone: str
    roles: list[str] = []
    authorized: bool = False


class AccountsIn(Schema):
    accounts: list[AccountIn]


class AccountIdIn(Schema):
    id: str


class PhoneIn(Schema):
    phone: str = ""
    roles: list[str] = []
    id: str = ""


class MonitorIn(Schema):
    id: str = ""
    enabled: bool = False


class CodeIn(Schema):
    phone: str
    code: str
    roles: list[str] = []


class PasswordIn(Schema):
    phone: str
    password: str
    roles: list[str] = []


@router.get("/settings")
def settings_read(request):
    user = require_ops_user(request)
    require_owner(user)
    return read_settings()


@router.post("/settings/payment")
def settings_payment(request, payload: PaymentIn):
    user = require_ops_user(request)
    require_owner(user)
    return save_payment(user, payload.model_dump())


@router.post("/settings/payment-brand")
def settings_payment_brand(request, payload: PaymentBrandIn):
    user = require_ops_user(request)
    require_owner(user)
    return save_payment_brand(user, payload.model_dump())


@router.post("/settings/notify")
def settings_notify(request, payload: NotifyIn):
    user = require_ops_user(request)
    require_owner(user)
    return save_notify(user, payload.notify_telegram)


@router.post("/settings/notify/check")
def settings_notify_check(request, payload: NotifyIn):
    user = require_ops_user(request)
    require_owner(user)
    return check_notify(payload.notify_telegram)


@router.post("/settings/wallet")
def settings_wallet(request, payload: WalletIn):
    user = require_ops_user(request)
    require_owner(user)
    return save_wallet(user, payload.model_dump())


@router.post("/settings/accounts")
def settings_accounts(request, payload: AccountsIn):
    user = require_ops_user(request)
    require_owner(user)
    return save_accounts(user, [item.model_dump() for item in payload.accounts])


@router.post("/settings/telegram/remove")
def settings_telegram_remove(request, payload: AccountIdIn):
    user = require_ops_user(request)
    require_owner(user)
    return remove_account(user, payload.id)


@router.post("/settings/telegram/code")
def settings_telegram_code(request, payload: PhoneIn):
    user = require_ops_user(request)
    require_owner(user)
    return send_code(payload.phone, payload.roles)


@router.post("/settings/telegram/confirm")
def settings_telegram_confirm(request, payload: CodeIn):
    user = require_ops_user(request)
    require_owner(user)
    return confirm_code(payload.phone, payload.code, payload.roles)


@router.post("/settings/telegram/password")
def settings_telegram_password(request, payload: PasswordIn):
    user = require_ops_user(request)
    require_owner(user)
    return confirm_password(payload.phone, payload.password, payload.roles)


@router.post("/settings/telegram/check")
def settings_telegram_check(request, payload: PhoneIn):
    user = require_ops_user(request)
    require_owner(user)
    return check_account(payload.phone, payload.id)


@router.post("/settings/telegram/logout")
def settings_telegram_logout(request, payload: PhoneIn):
    user = require_ops_user(request)
    require_owner(user)
    return logout_account(payload.phone, payload.id)


@router.post("/settings/telegram/fragment/login")
def settings_fragment_login(request, payload: PhoneIn):
    user = require_ops_user(request)
    require_owner(user)
    return fragment_login(payload.id)


@router.post("/settings/telegram/fragment/check")
def settings_fragment_check(request, payload: PhoneIn):
    user = require_ops_user(request)
    require_owner(user)
    return fragment_check(payload.id)


@router.post("/settings/telegram/fragment/logout")
def settings_fragment_logout(request, payload: PhoneIn):
    user = require_ops_user(request)
    require_owner(user)
    return fragment_logout(payload.id)


@router.post("/settings/telegram/monitor")
def settings_telegram_monitor(request, payload: MonitorIn):
    user = require_ops_user(request)
    require_owner(user)
    return set_monitor(payload.id, payload.enabled)


def _query(limit: int, offset: int, q: str, status: str = "", days: int = 0, client_id: int = 0) -> str:
    from urllib.parse import urlencode

    params = {"limit": limit, "offset": offset, "q": q}
    if status:
        params["status"] = status
    if days > 0:
        params["days"] = days
    if client_id:
        params["client_id"] = client_id
    return "?" + urlencode(params)


@router.get("/bots")
def bots(request):
    user = require_ops_user(request)
    require_owner(user)

    def one(project: str) -> dict | None:
        try:
            card = fetch_project(project, "/bot", timeout=12)
        except ClientError:
            return None
        if not isinstance(card, dict):
            return None
        return {
            "project": project,
            "username": card.get("username") or "",
            "first_name": card.get("first_name") or "",
            "last_name": card.get("last_name") or "",
            "photo": f"/api/ops/{project}/bot/photo" if card.get("has_photo") else "",
        }

    with ThreadPoolExecutor(max_workers=2) as pool:
        cards = [card for card in pool.map(one, ("starpay", "bitz")) if card]
    return {"bots": cards}


@router.get("/events")
def events(request):
    user = require_ops_user(request)
    if user.ops_role not in {User.OpsRole.OWNER, User.OpsRole.STARPAY}:
        raise ClientError("OPS_FORBIDDEN", "Project is not allowed", 403)
    if not acquire_browser_slot():
        raise ClientError(
            "OPS_EVENTS_BUSY",
            "Ops events are busy",
            503,
            headers={"Retry-After": "5"},
        )

    class _BrowserSseStream:
        def __init__(self):
            self._released = False

        def __iter__(self):
            try:
                yield from iter_ops_browser_stream()
            finally:
                self.close()

        def close(self):
            if self._released:
                return
            self._released = True
            release_browser_slot()

    stream = _BrowserSseStream()
    try:
        response = StreamingHttpResponse(stream, content_type="text/event-stream")
        response["Cache-Control"] = "no-store"
        response["X-Accel-Buffering"] = "no"
        return response
    except Exception:
        stream.close()
        raise


@router.get("/{project}/bot/photo")
def bot_photo(request, project: str):
    user = require_ops_user(request)
    require_owner(user)
    assert_project(user, project)
    response = fetch_project_raw(project, "/bot/photo")
    if response.status_code >= 400 or not response.content:
        raise ClientError("BOT_PHOTO_MISSING", "Bot photo is not available", 404)
    content_type = (response.headers.get("content-type") or "image/jpeg").split(";", 1)[0]
    photo = HttpResponse(response.content, content_type=content_type)
    photo["Cache-Control"] = "private, max-age=86400"
    return photo


@router.get("/{project}/stats")
def stats(request, project: str):
    user = require_ops_user(request)
    if project == "all":
        if user.ops_role != User.OpsRole.OWNER:
            raise ClientError("OPS_FORBIDDEN", "Project is not allowed", 403)
        return combined_stats()
    assert_project(user, project)
    return fetch_project(project, "/stats")


@router.get("/{project}/orders")
def orders(request, project: str, limit: int = 20, offset: int = 0, q: str = "", status: str = "", days: int = 0, client_id: int = 0):
    user = require_ops_user(request)
    assert_project(user, project)
    return fetch_project(project, f"/orders{_query(limit, offset, q, status, days, client_id)}")


@router.get("/{project}/orders/{order_id}")
def order_detail(request, project: str, order_id: str):
    user = require_ops_user(request)
    assert_project(user, project)
    return fetch_project(project, f"/orders/{order_id}")


@router.post("/{project}/orders/{order_id}/{action}")
def order_action(request, project: str, order_id: str, action: str, payload: FreezeIn | None = None):
    user = require_ops_user(request)
    assert_project(user, project)
    if action not in ACTIONS:
        raise ClientError("ACTION_NOT_FOUND", "Unknown action", 404)
    body = {"reason": (payload.reason if payload else "")[:255]} if action == "freeze" else None
    result = fetch_project(project, f"/orders/{order_id}/{action}", method="POST", payload=body)
    record_audit(actor=user, project=project, action=action, order_id=order_id)
    return result


@router.get("/{project}/customers")
def customers(request, project: str, limit: int = 20, offset: int = 0, q: str = "", status: str = "", days: int = 0):
    user = require_ops_user(request)
    assert_project(user, project)
    return fetch_project(project, f"/customers{_query(limit, offset, q, status, days)}")


@router.get("/{project}/customers/{customer_id}")
def customer_detail(request, project: str, customer_id: int):
    user = require_ops_user(request)
    assert_project(user, project)
    return fetch_project(project, f"/customers/{customer_id}")
