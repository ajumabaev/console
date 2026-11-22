"""Minimal Telegram Bot HTTP client (api.telegram.org). Never log bot tokens."""

from __future__ import annotations

import logging
import re
import time
from typing import Any

import httpx

logger = logging.getLogger(__name__)

TELEGRAM_API_BASE = "https://api.telegram.org"
DEFAULT_TIMEOUT = 10.0


class TelegramApiError(Exception):
    def __init__(self, method: str, description: str, *, status_code: int | None = None):
        self.method = method
        self.description = description
        self.status_code = status_code
        super().__init__(method, description, status_code)


def _call(token: str, method: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
    if not token:
        raise TelegramApiError(method, "Bot token is empty")
    url = f"{TELEGRAM_API_BASE}/bot{token}/{method}"
    try:
        with httpx.Client(timeout=DEFAULT_TIMEOUT) as client:
            response = client.post(url, json=payload or {})
    except httpx.HTTPError as exc:
        logger.warning("telegram_http_error method=%s err=%s", method, type(exc).__name__)
        raise TelegramApiError(method, "Telegram network error") from exc

    try:
        data = response.json()
    except ValueError as exc:
        logger.warning("telegram_bad_json method=%s status=%s", method, response.status_code)
        raise TelegramApiError(method, "Invalid Telegram response", status_code=response.status_code) from exc

    if not isinstance(data, dict) or not data.get("ok"):
        description = ""
        if isinstance(data, dict):
            description = str(data.get("description") or data.get("error_code") or "Telegram API error")
        else:
            description = "Telegram API error"
        logger.warning(
            "telegram_api_rejected method=%s status=%s description=%s",
            method,
            response.status_code,
            description[:200],
        )
        raise TelegramApiError(method, description, status_code=response.status_code)
    result = data.get("result")
    return result if isinstance(result, dict) else {"result": result}


def _retry_after_seconds(description: str) -> float:
    matched = re.search(r"retry after (\d+)", description or "", flags=re.IGNORECASE)
    if not matched:
        return 2.0
    return max(1.0, float(matched.group(1)))


def _call_retry_on_429(
    token: str,
    method: str,
    payload: dict[str, Any] | None = None,
    *,
    max_attempts: int = 5,
) -> dict[str, Any]:
    last_exc: TelegramApiError | None = None
    for attempt in range(max_attempts):
        try:
            return _call(token, method, payload)
        except TelegramApiError as exc:
            last_exc = exc
            if exc.status_code == 429 and attempt < max_attempts - 1:
                delay = _retry_after_seconds(exc.description)
                logger.info(
                    "telegram_rate_limited method=%s retry_in=%ss attempt=%s",
                    method,
                    delay,
                    attempt + 1,
                )
                time.sleep(delay + 0.25)
                continue
            raise
    if last_exc is not None:
        raise last_exc
    raise TelegramApiError(method, "Telegram API error")


def set_webhook(*, token: str, url: str, secret_token: str) -> dict[str, Any]:
    return _call_retry_on_429(
        token,
        "setWebhook",
        {
            "url": url,
            "secret_token": secret_token,
            "allowed_updates": ["message", "callback_query"],
            "drop_pending_updates": False,
        },
    )


def delete_webhook(*, token: str, drop_pending_updates: bool = False) -> dict[str, Any]:
    return _call(
        token,
        "deleteWebhook",
        {"drop_pending_updates": drop_pending_updates},
    )


def get_me(*, token: str) -> dict[str, Any]:
    return _call(token, "getMe")


def get_chat(*, token: str, chat_id: str | int) -> dict[str, Any]:
    return _call(token, "getChat", {"chat_id": chat_id})


def set_my_name(*, token: str, name: str) -> dict[str, Any]:
    return _call(token, "setMyName", {"name": name[:64]})


def set_my_description(*, token: str, description: str) -> dict[str, Any]:
    """Empty-chat blurb («What can this bot do?» / «Что умеет этот бот?»), max 512."""
    return _call(token, "setMyDescription", {"description": description[:512]})


def set_my_short_description(*, token: str, short_description: str) -> dict[str, Any]:
    """Bot profile About / short description on the profile page, max 120."""
    return _call(
        token,
        "setMyShortDescription",
        {"short_description": short_description[:120]},
    )


def set_my_commands(*, token: str, commands: list[dict[str, str]]) -> dict[str, Any]:
    return _call(token, "setMyCommands", {"commands": commands})


def set_chat_menu_button(*, token: str, web_app_url: str, text: str = "Open store") -> dict[str, Any]:
    label = (text or "Open store").strip()[:64] or "Open store"
    return _call(
        token,
        "setChatMenuButton",
        {
            "menu_button": {
                "type": "web_app",
                "text": label,
                "web_app": {"url": web_app_url},
            }
        },
    )


def send_message(
    *,
    token: str,
    chat_id: int,
    text: str,
    reply_markup: dict[str, Any] | None = None,
) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "chat_id": chat_id,
        "text": text[:4096],
    }
    if reply_markup is not None:
        payload["reply_markup"] = reply_markup
    return _call(token, "sendMessage", payload)


def answer_callback_query(
    *,
    token: str,
    callback_query_id: str,
    text: str | None = None,
) -> dict[str, Any]:
    payload: dict[str, Any] = {"callback_query_id": callback_query_id}
    if text:
        payload["text"] = text[:200]
    return _call(token, "answerCallbackQuery", payload)
