"""One settings writer for both projects. The browser never sees project tokens."""

from __future__ import annotations

import logging

from .exceptions import ClientError
from .models import User
from .ops_proxy import assert_project, fetch_project, record_audit

logger = logging.getLogger(__name__)


def require_owner(user: User) -> None:
    if user.ops_role != User.OpsRole.OWNER:
        raise ClientError("OPS_FORBIDDEN", "Settings require the owner role", 403)


def _mask_phone(value: str) -> str:
    digits = "".join(ch for ch in (value or "") if ch.isdigit())
    if "•" in (value or ""):
        return value
    if digits.startswith("998") and len(digits) >= 12:
        local = digits[3:12]
        return f"+998 {local[:2]} ••• •• {local[7:]}"
    if len(digits) >= 6:
        return f"+{digits[:3]} ••• {digits[-2:]}"
    return ""


def _hide_secrets(data: dict) -> dict:
    wallet = data.get("wallet")
    if isinstance(wallet, dict):
        wallet.pop("mnemonic", None)
    for account in data.get("accounts") or []:
        if isinstance(account, dict):
            account["phone"] = _mask_phone(str(account.get("phone") or ""))
    return data


def partner_scope(user: User) -> str:
    """StarPay partner id is the Console user id, and only for an account created in StarPay admin."""
    assert_project(user, "starpay")
    if not user.is_partner:
        return ""
    return str(user.pk)


def _star(user: User, path: str, payload: dict | None = None, *, method: str = "POST", timeout: float = 20.0) -> dict:
    partner_id = partner_scope(user)
    if not partner_id:
        raise ClientError("PARTNER_REQUIRED", "This account is not a StarPay partner", 403)
    return fetch_project("starpay", path, method=method, payload=payload, timeout=timeout, partner_id=partner_id)


def _write(user: User, path: str, payload: dict, action: str) -> dict:
    result = _hide_secrets(_star(user, path, payload, timeout=30.0))
    record_audit(actor=user, project="starpay", action=action, order_id="")
    return result


def pay_debt(user: User) -> dict:
    result = _star(user, "/debt/pay", {})
    record_audit(actor=user, project="starpay", action="debt_invoice", order_id="")
    return result


def read_settings(user: User) -> dict:
    return _hide_secrets(_star(user, "/settings", method="GET"))


def add_card(user: User, payload: dict) -> dict:
    return _write(user, "/settings/cards", payload, "settings_payment")


def remove_card(user: User, card_id: str) -> dict:
    return _write(user, "/settings/cards/remove", {"id": card_id}, "settings_payment")


def add_wallet(user: User, payload: dict) -> dict:
    return _write(user, "/settings/wallets", payload, "settings_wallet")


def remove_wallet(user: User, wallet_id: str) -> dict:
    return _write(user, "/settings/wallets/remove", {"id": wallet_id}, "settings_wallet")


def save_notify(user: User, username: str) -> dict:
    return _write(user, "/settings/notify", {"notify_telegram": username}, "settings_notify")


def check_notify(user: User, username: str) -> dict:
    return _star(user, "/settings/notify/check", {"notify_telegram": username})


def save_accounts(user: User, accounts: list[dict]) -> dict:
    return _write(user, "/settings/accounts", {"accounts": accounts}, "settings_accounts")


def remove_account(user: User, account_id: str) -> dict:
    return _write(user, "/settings/accounts/remove", {"id": account_id}, "settings_accounts")


def _public_auth(result: dict) -> dict:
    return {
        "id": result.get("id") or "",
        "authorized": bool(result.get("authorized")),
        "password_required": bool(result.get("password_required")),
        "already_authorized": bool(result.get("already_authorized")),
    }


def send_code(user: User, phone: str, roles: list[str]) -> dict:
    return _public_auth(_star(user, "/telegram/code", {"phone": phone, "roles": roles}, timeout=120.0))


def confirm_code(user: User, phone: str, code: str, roles: list[str]) -> dict:
    payload = {"phone": phone, "code": code, "roles": roles}
    return _public_auth(_star(user, "/telegram/confirm", payload, timeout=120.0))


def confirm_password(user: User, phone: str, password: str, roles: list[str]) -> dict:
    payload = {"phone": phone, "password": password, "roles": roles}
    return _public_auth(_star(user, "/telegram/password", payload, timeout=120.0))


def _status(result: dict) -> dict:
    out = _public_auth(result)
    if "fragment_active" in result:
        out["fragment_active"] = result.get("fragment_active")
    if "payment_active" in result:
        out["payment_active"] = result.get("payment_active")
    return out


def check_account(user: User, phone: str, account_id: str = "") -> dict:
    return _status(_star(user, "/telegram/check", {"phone": phone, "id": account_id}))


def logout_account(user: User, phone: str, account_id: str = "") -> dict:
    return _public_auth(_star(user, "/telegram/logout", {"phone": phone, "id": account_id}, timeout=30.0))


def fragment_login(user: User, account_id: str) -> dict:
    return _status(_star(user, "/telegram/fragment/login", {"id": account_id}))


def fragment_check(user: User, account_id: str) -> dict:
    return _status(_star(user, "/telegram/fragment/check", {"id": account_id}))


def fragment_logout(user: User, account_id: str) -> dict:
    return _status(_star(user, "/telegram/fragment/logout", {"id": account_id}))


def set_monitor(user: User, account_id: str, enabled: bool) -> dict:
    return _status(_star(user, "/telegram/monitor", {"id": account_id, "enabled": enabled}))
