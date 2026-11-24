"""Phase4 bot API."""

from __future__ import annotations

from ninja import Router, Schema

from . import bot_services
from .api_helpers import require_store_user, resolve_reporting_timezone

router = Router(tags=["bot"])


class BotPatchIn(Schema):
    display_name: str | None = None
    # username is Telegram-owned (getMe) — not accepted on PATCH.
    description: str | None = None
    token: str | None = None
    welcome_enabled: bool | None = None
    welcome_message: str | None = None


class BotCommandPatchIn(Schema):
    is_active: bool | None = None
    description: str | None = None


@router.get("/bot")
def bot_get(request):
    user, store, _membership = require_store_user(request)
    return bot_services.get_bot(store, locale=getattr(user, "locale", None))


@router.patch("/bot")
def bot_patch(request, body: BotPatchIn):
    user, store, _membership = require_store_user(request)
    return bot_services.update_bot(
        store,
        body.model_dump(exclude_unset=True),
        locale=getattr(user, "locale", None),
    )


@router.post("/bot/token/reveal")
def bot_token_reveal(request):
    user, store, membership = require_store_user(request)
    return bot_services.reveal_bot_token(store=store, user=user, membership=membership)


@router.post("/bot/start")
def bot_start(request):
    _user, store, _membership = require_store_user(request)
    return bot_services.start_bot(store)


@router.post("/bot/stop")
def bot_stop(request):
    _user, store, _membership = require_store_user(request)
    return bot_services.stop_bot(store)


@router.post("/bot/telegram/resync")
def bot_telegram_resync(request):
    _user, store, _membership = require_store_user(request)
    return bot_services.resync_telegram(store)


@router.get("/bot/commands")
def bot_commands_list(request):
    user, store, _membership = require_store_user(request)
    return bot_services.list_commands(store, locale=getattr(user, "locale", None))


@router.patch("/bot/commands/{command_id}")
def bot_commands_patch(request, command_id: int, body: BotCommandPatchIn):
    _user, store, _membership = require_store_user(request)
    return bot_services.update_command(store, command_id, body.model_dump(exclude_unset=True))


@router.get("/bot/broadcasts")
def bot_broadcasts(request):
    _user, store, _membership = require_store_user(request)
    return bot_services.list_broadcasts(store)


@router.get("/bot/events")
def bot_events(request):
    _user, store, _membership = require_store_user(request)
    return bot_services.list_bot_events(store)


@router.get("/bot/activity")
def bot_activity(request, period: str | None = None, timezone: str | None = None):
    user, store, _membership = require_store_user(request)
    tz = resolve_reporting_timezone(request, query_timezone=timezone, user=user)
    return bot_services.bot_activity_charts(store, period=period, reporting_tz=tz)
