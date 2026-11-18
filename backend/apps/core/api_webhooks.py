"""Public Telegram webhook ingress (no JWT)."""

from __future__ import annotations

import json
import logging
from uuid import UUID

from django.http import HttpRequest, JsonResponse
from ninja import Router

from .exceptions import ClientError
from .webhook_services import SECRET_HEADER, handle_telegram_webhook

router = Router(tags=["webhooks"])
logger = logging.getLogger(__name__)


@router.post("/webhooks/telegram/{public_id}")
def telegram_webhook(request: HttpRequest, public_id: UUID):
    secret = request.headers.get(SECRET_HEADER) or ""
    try:
        raw = request.body.decode("utf-8") if request.body else "{}"
        payload = json.loads(raw or "{}")
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ClientError("INVALID_UPDATE", "Invalid Telegram update JSON", 400) from exc
    if not isinstance(payload, dict):
        raise ClientError("INVALID_UPDATE", "Update must be an object", 400)

    result = handle_telegram_webhook(
        public_id=public_id,
        secret_token=secret,
        update=payload,
    )
    response = JsonResponse(result, status=200)
    response["Cache-Control"] = "no-store"
    return response
