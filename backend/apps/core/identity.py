"""Lightweight identity touches (last_seen) with Redis debounce — NikoVella-style."""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from .redis_client import get_redis

logger = logging.getLogger(__name__)

LAST_SEEN_DEBOUNCE_SEC = 5 * 60


def _last_seen_cache_key(user_id: int) -> str:
    return f"storebox:user:last_seen:{user_id}"


def touch_last_seen(*, user_id: int) -> bool:
    """Update User.last_seen at most once per LAST_SEEN_DEBOUNCE_SEC."""
    from .models import User

    key = _last_seen_cache_key(user_id)
    try:
        if get_redis().get(key):
            return False
    except Exception:
        logger.warning("last_seen_cache_get_failed user_id=%s", user_id, exc_info=True)

    now = datetime.now(timezone.utc)
    User.objects.filter(pk=user_id).update(last_seen=now)
    try:
        get_redis().setex(key, LAST_SEEN_DEBOUNCE_SEC, "1")
    except Exception:
        logger.warning("last_seen_cache_set_failed user_id=%s", user_id, exc_info=True)
    return True
