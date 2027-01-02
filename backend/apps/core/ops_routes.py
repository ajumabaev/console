"""Ops panel routes. The browser never sees StarPay or Bitz tokens."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor

from django.http import HttpResponse, StreamingHttpResponse
from ninja import Router, Schema

from .exceptions import ClientError
from .jwt_auth import extract_access_token
from .models import User
from .ops_events import (
    browser_stream_current,
    close_browser_stream,
    iter_ops_browser_stream,
    open_browser_stream,
)
from .ops_proxy import ACTIONS, combined_stats, fetch_project, fetch_project_raw, record_audit, assert_project
from .ops_settings import (
    add_card,
    add_wallet,
    check_account,
    check_notify,
    confirm_code,
    confirm_password,
    fragment_check,
    fragment_login,
    fragment_logout,
    logout_account,
    read_settings,
    partner_scope,
    pay_debt,
    remove_account,
    remove_card,
    remove_wallet,
    require_owner,
    save_accounts,
    save_notify,
    send_code,
    set_monitor,
)
from .services import get_user_from_access

router = Router()

_EMPTY_STATS = {
    "orders_today": 0,
    "completed_today": 0,
    "in_progress": 0,
    "revenue_today": "0.00",
    "revenue_currency": "UZS",
    "commission": {"default": "0.00", "stars": "0.00", "premium": "0.00", "gifts": "0.00"},
    "debt": {"accrued": "0.00", "paid": "0.00", "due": "0.00", "currency": "UZS", "pending": None},
    "clients_hidden": True,
}


class FreezeIn(Schema):
    reason: str = ""


def require_ops_user(request) -> User:
    user = get_user_from_access(extract_access_token(request))
    if user is None or not user.is_active or (user.account_frozen and not user.is_partner):
        raise ClientError("AUTH_REQUIRED", "Authentication required", 401)
    if not user.ops_role:
        raise ClientError("OPS_FORBIDDEN", "Ops access is not allowed", 403)
    if user.account_frozen and request.method != "GET":
        raise ClientError("PARTNER_FROZEN", "Your account is frozen: read-only access", 403)
    return user


class CardIn(Schema):
    card_number: str
    holder_first_name: str
    holder_last_name: str
    brand: str = "humo"


class NotifyIn(Schema):
    notify_telegram: str = ""


class WalletIn(Schema):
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


@router.post("/debt/pay")
def debt_pay(request):
    return pay_debt(require_ops_user(request))


@router.get("/settings")
def settings_read(request):
    return read_settings(require_ops_user(request))


@router.post("/settings/cards")
def settings_card_add(request, payload: CardIn):
    return add_card(require_ops_user(request), payload.model_dump())


@router.post("/settings/cards/remove")
def settings_card_remove(request, payload: AccountIdIn):
    return remove_card(require_ops_user(request), payload.id)


@router.post("/settings/wallets")
def settings_wallet_add(request, payload: WalletIn):
    return add_wallet(require_ops_user(request), payload.model_dump())


@router.post("/settings/wallets/remove")
def settings_wallet_remove(request, payload: AccountIdIn):
    return remove_wallet(require_ops_user(request), payload.id)


@router.post("/settings/notify")
def settings_notify(request, payload: NotifyIn):
    return save_notify(require_ops_user(request), payload.notify_telegram)


@router.post("/settings/notify/check")
def settings_notify_check(request, payload: NotifyIn):
    return check_notify(require_ops_user(request), payload.notify_telegram)


@router.post("/settings/accounts")
def settings_accounts(request, payload: AccountsIn):
    return save_accounts(require_ops_user(request), [item.model_dump() for item in payload.accounts])


@router.post("/settings/telegram/remove")
def settings_telegram_remove(request, payload: AccountIdIn):
    return remove_account(require_ops_user(request), payload.id)


@router.post("/settings/telegram/code")
def settings_telegram_code(request, payload: PhoneIn):
    return send_code(require_ops_user(request), payload.phone, payload.roles)


@router.post("/settings/telegram/confirm")
def settings_telegram_confirm(request, payload: CodeIn):
    return confirm_code(require_ops_user(request), payload.phone, payload.code, payload.roles)


@router.post("/settings/telegram/password")
def settings_telegram_password(request, payload: PasswordIn):
    return confirm_password(require_ops_user(request), payload.phone, payload.password, payload.roles)


@router.post("/settings/telegram/check")
def settings_telegram_check(request, payload: PhoneIn):
    return check_account(require_ops_user(request), payload.phone, payload.id)


@router.post("/settings/telegram/logout")
def settings_telegram_logout(request, payload: PhoneIn):
    return logout_account(require_ops_user(request), payload.phone, payload.id)


@router.post("/settings/telegram/fragment/login")
def settings_fragment_login(request, payload: PhoneIn):
    return fragment_login(require_ops_user(request), payload.id)


@router.post("/settings/telegram/fragment/check")
def settings_fragment_check(request, payload: PhoneIn):
    return fragment_check(require_ops_user(request), payload.id)


@router.post("/settings/telegram/fragment/logout")
def settings_fragment_logout(request, payload: PhoneIn):
    return fragment_logout(require_ops_user(request), payload.id)


@router.post("/settings/telegram/monitor")
def settings_telegram_monitor(request, payload: MonitorIn):
    return set_monitor(require_ops_user(request), payload.id, payload.enabled)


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


def _bot_projects(user: User) -> tuple[str, ...]:
    if user.ops_role in {User.OpsRole.OWNER, User.OpsRole.STARPAY}:
        return ("starpay",)
    return ()


@router.get("/bots")
def bots(request):
    user = require_ops_user(request)
    projects = _bot_projects(user)
    if not projects:
        raise ClientError("OPS_FORBIDDEN", "Project is not allowed", 403)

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

    with ThreadPoolExecutor(max_workers=len(projects)) as pool:
        cards = [card for card in pool.map(one, projects) if card]
    return {"bots": cards}


@router.get("/events")
def events(request):
    user = require_ops_user(request)
    if user.ops_role not in {User.OpsRole.OWNER, User.OpsRole.STARPAY}:
        raise ClientError("OPS_FORBIDDEN", "Project is not allowed", 403)
    generation = open_browser_stream(user.pk)
    if generation is None:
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
                yield from iter_ops_browser_stream(lambda: browser_stream_current(user.pk, generation))
            finally:
                self.close()

        def close(self):
            if self._released:
                return
            self._released = True
            close_browser_stream(user.pk, generation)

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


def _starpay_partner(user: User, project: str) -> str:
    """Header for StarPay only. The owner is not a partner and must not mint a row."""
    if project not in ("starpay", "all"):
        return ""
    return partner_scope(user)


@router.get("/{project}/stats")
def stats(request, project: str):
    user = require_ops_user(request)
    if project == "all":
        if user.ops_role != User.OpsRole.OWNER:
            raise ClientError("OPS_FORBIDDEN", "Project is not allowed", 403)
        scope = _starpay_partner(user, project)
        if not scope:
            return dict(_EMPTY_STATS)
        return combined_stats(scope)
    assert_project(user, project)
    scope = _starpay_partner(user, project)
    if project == "starpay" and not scope:
        return dict(_EMPTY_STATS)
    return fetch_project(project, "/stats", partner_id=scope)


@router.get("/{project}/orders")
def orders(request, project: str, limit: int = 20, offset: int = 0, q: str = "", status: str = "", days: int = 0, client_id: int = 0):
    user = require_ops_user(request)
    assert_project(user, project)
    scope = _starpay_partner(user, project)
    if project == "starpay" and not scope:
        return {"items": [], "total": 0}
    return fetch_project(project, f"/orders{_query(limit, offset, q, status, days, client_id)}", partner_id=scope)


@router.get("/{project}/orders/{order_id}")
def order_detail(request, project: str, order_id: str):
    user = require_ops_user(request)
    assert_project(user, project)
    scope = _starpay_partner(user, project)
    if project == "starpay" and not scope:
        raise ClientError("ORDER_NOT_FOUND", "Order not found", 404)
    return fetch_project(project, f"/orders/{order_id}", partner_id=scope)


@router.post("/{project}/orders/{order_id}/{action}")
def order_action(request, project: str, order_id: str, action: str, payload: FreezeIn | None = None):
    user = require_ops_user(request)
    assert_project(user, project)
    if action not in ACTIONS:
        raise ClientError("ACTION_NOT_FOUND", "Unknown action", 404)
    scope = _starpay_partner(user, project)
    if project == "starpay" and not scope:
        raise ClientError("ORDER_NOT_FOUND", "Order not found", 404)
    body = {"reason": (payload.reason if payload else "")[:255]} if action == "freeze" else None
    result = fetch_project(
        project, f"/orders/{order_id}/{action}", method="POST", payload=body, partner_id=scope
    )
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
