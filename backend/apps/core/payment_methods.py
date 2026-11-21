"""InPay Click/Payme credentials + helpers (billing + future storefront)."""

from __future__ import annotations

from django.conf import settings

METHOD_CLICK = "click"
METHOD_PAYME = "payme"

METHOD_TO_PROVIDER = {
    METHOD_CLICK: "inpay_click",
    METHOD_PAYME: "inpay_payme",
}


def _first_nonempty(*values: str) -> str:
    for value in values:
        cleaned = (value or "").strip()
        if cleaned:
            return cleaned
    return ""


def resolve_inpay_merchant_id() -> str:
    return _first_nonempty(getattr(settings, "INPAY_MERCHANT_ID", ""))


def resolve_inpay_merchant_token() -> str:
    return _first_nonempty(getattr(settings, "INPAY_MERCHANT_TOKEN", ""))


def resolve_inpay_webhook_secret() -> str:
    return _first_nonempty(getattr(settings, "INPAY_WEBHOOK_SECRET", ""))


def inpay_configured() -> bool:
    return bool(resolve_inpay_merchant_id() and resolve_inpay_merchant_token())


def method_available(method_id: str) -> bool:
    if not inpay_configured():
        return False
    return method_id in {METHOD_CLICK, METHOD_PAYME}
