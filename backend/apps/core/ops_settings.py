"""One settings writer for both projects. The browser never sees project tokens."""

from __future__ import annotations

import logging

from .exceptions import ClientError
from .models import OpsSharedState, User
from .ops_proxy import fetch_project, record_audit

logger = logging.getLogger(__name__)


def require_owner(user: User) -> None:
    if user.ops_role != User.OpsRole.OWNER:
        raise ClientError("OPS_FORBIDDEN", "Settings require the owner role", 403)


def _state() -> OpsSharedState:
    row, _created = OpsSharedState.objects.get_or_create(pk=1, defaults={"accounts": []})
    return row


def _remember(accounts: list[dict]) -> None:
    row = _state()
    row.accounts = [
        {"phone": item.get("phone") or "", "roles": item.get("roles") or []}
        for item in accounts
        if item.get("phone")
    ]
    row.save(update_fields=["accounts", "updated_at"])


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


def read_settings() -> dict:
    return _hide_secrets(fetch_project("starpay", "/settings"))


def _star(path: str, payload: dict | None, *, timeout: float = 20.0) -> dict:
    return fetch_project("starpay", path, method="POST", payload=payload, timeout=timeout)


def save_payment(user: User, payload: dict) -> dict:
    result = _star("/settings/payment", payload)
    record_audit(actor=user, project="starpay", action="settings_payment", order_id="")
    return result


def save_payment_brand(user: User, payload: dict) -> dict:
    result = _star("/settings/payment-brand", payload)
    record_audit(actor=user, project="starpay", action="settings_payment_brand", order_id="")
    return result


def save_notify(user: User, username: str) -> dict:
    result = _star("/settings/notify", {"notify_telegram": username})
    record_audit(actor=user, project="starpay", action="settings_notify", order_id="")
    return result


def check_notify(username: str) -> dict:
    return _star("/settings/notify/check", {"notify_telegram": username})


def save_wallet(user: User, payload: dict) -> dict:
    result = _hide_secrets(_star("/settings/wallet", payload, timeout=30.0))
    record_audit(actor=user, project="starpay", action="settings_wallet", order_id="")
    return result


def remove_account(user: User, account_id: str) -> dict:
    result = fetch_project(
        "starpay",
        "/settings/accounts/remove",
        method="POST",
        payload={"id": account_id},
        timeout=20.0,
    )
    record_audit(actor=user, project="starpay", action="settings_accounts", order_id="")
    return {"accounts": result.get("accounts") or []}


def save_accounts(user: User, accounts: list[dict]) -> dict:
    star = fetch_project(
        "starpay",
        "/settings/accounts",
        method="POST",
        payload={"accounts": accounts},
        timeout=20.0,
    )
    record_audit(actor=user, project="starpay", action="settings_accounts", order_id="")
    return {"accounts": _hide_secrets({"accounts": star.get("accounts") or []})["accounts"]}


def _public_auth(result: dict) -> dict:
    return {
        "id": result.get("id") or "",
        "authorized": bool(result.get("authorized")),
        "password_required": bool(result.get("password_required")),
        "already_authorized": bool(result.get("already_authorized")),
    }


def send_code(phone: str, roles: list[str]) -> dict:
    result = fetch_project(
        "starpay",
        "/telegram/code",
        method="POST",
        payload={"phone": phone, "roles": roles},
        timeout=120.0,
    )
    return _public_auth(result)


def confirm_code(phone: str, code: str, roles: list[str]) -> dict:
    result = fetch_project(
        "starpay",
        "/telegram/confirm",
        method="POST",
        payload={"phone": phone, "code": code, "roles": roles},
        timeout=120.0,
    )
    return _public_auth(result)


def confirm_password(phone: str, password: str, roles: list[str]) -> dict:
    result = fetch_project(
        "starpay",
        "/telegram/password",
        method="POST",
        payload={"phone": phone, "password": password, "roles": roles},
        timeout=120.0,
    )
    return _public_auth(result)


def _status(result: dict) -> dict:
    out = _public_auth(result)
    if "fragment_active" in result:
        out["fragment_active"] = result.get("fragment_active")
    if "payment_active" in result:
        out["payment_active"] = result.get("payment_active")
    return out


def check_account(phone: str, account_id: str = "") -> dict:
    result = fetch_project(
        "starpay",
        "/telegram/check",
        method="POST",
        payload={"phone": phone, "id": account_id},
        timeout=20.0,
    )
    return _status(result)


def logout_account(phone: str, account_id: str = "") -> dict:
    result = fetch_project(
        "starpay",
        "/telegram/logout",
        method="POST",
        payload={"phone": phone, "id": account_id},
        timeout=30.0,
    )
    return _public_auth(result)


def fragment_login(account_id: str) -> dict:
    return _status(
        _star("/telegram/fragment/login", {"id": account_id}, timeout=120.0)
    )


def fragment_check(account_id: str) -> dict:
    return _status(_star("/telegram/fragment/check", {"id": account_id}, timeout=30.0))


def fragment_logout(account_id: str) -> dict:
    return _status(_star("/telegram/fragment/logout", {"id": account_id}))


def set_monitor(account_id: str, enabled: bool) -> dict:
    return _status(_star("/telegram/monitor", {"id": account_id, "enabled": enabled}))
