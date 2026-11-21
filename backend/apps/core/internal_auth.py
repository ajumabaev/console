"""Optional internal service token for Next→Django server fetches."""

from __future__ import annotations

import hmac
import logging

from django.conf import settings
from django.http import HttpRequest, JsonResponse

logger = logging.getLogger(__name__)

HEADER = "HTTP_X_STOREBOX_INTERNAL_TOKEN"


class InternalServiceTokenMiddleware:
    """If a caller sends X-Storebox-Internal-Token, it must match settings.

    Browser→Next rewrite traffic does not send the header (OK).
    Server-side Next fetches should send it so forged 'internal' claims fail.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request: HttpRequest):
        expected = (getattr(settings, "INTERNAL_SERVICE_TOKEN", "") or "").strip()
        provided = (request.META.get(HEADER) or "").strip()
        if provided:
            if not expected or not hmac.compare_digest(provided, expected):
                logger.warning("internal_token_rejected path=%s", request.path)
                return JsonResponse(
                    {"detail": "Invalid internal token", "code": "FORBIDDEN"},
                    status=403,
                )
        return self.get_response(request)
