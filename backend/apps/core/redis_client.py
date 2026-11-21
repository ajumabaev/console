"""Redis connection helper (JWT denylist + rate limits)."""

from __future__ import annotations

import redis
from django.conf import settings

_redis: redis.Redis | None = None


def get_redis() -> redis.Redis:
    global _redis
    if _redis is None:
        url = getattr(settings, "REDIS_CACHE_URL", None) or settings.REDIS_URL
        _redis = redis.from_url(
            url,
            decode_responses=True,
            socket_connect_timeout=2,
            socket_timeout=2,
        )
    return _redis
