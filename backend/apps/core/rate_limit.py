"""Redis sliding-window rate limits — shared across gunicorn workers."""

from __future__ import annotations

import logging
import time

from .redis_client import get_redis

logger = logging.getLogger(__name__)


def _redis_unavailable_for_limit(exc: BaseException) -> bool:
    """Redis up but writes blocked (disk/MISCONF) or still loading — do not 429 auth."""
    msg = str(exc).lower()
    return any(
        token in msg
        for token in (
            "misconf",
            "loading",
            "readonly",
            "unable to persist",
            "stop-writes-on-bgsave-error",
        )
    )


def allow_request(
    *,
    key: str,
    max_requests: int,
    window_seconds: int,
    fail_closed: bool = True,
) -> bool:
    """Return True when the request is within limits.

    Auth/money/mutation should pass fail_closed=True so Redis outages do not
    open spray. Read traffic may use fail_closed=False (fail-open).
    """
    if max_requests <= 0:
        return True
    now = time.time()
    # key shape: {bucket}:{u|ip}:{id} → redis storebox:rl:{bucket}:{u|ip}:{id}
    bucket_key = f"storebox:rl:{key}"
    try:
        client = get_redis()
        pipe = client.pipeline()
        pipe.zremrangebyscore(bucket_key, 0, now - window_seconds)
        member = f"{now:.6f}"
        pipe.zadd(bucket_key, {member: now})
        pipe.zcard(bucket_key)
        pipe.expire(bucket_key, window_seconds + 5)
        _, _, count, _ = pipe.execute()
        return int(count) <= max_requests
    except Exception as exc:
        if _redis_unavailable_for_limit(exc):
            logger.warning(
                "rate_limit_redis_degraded key=%s fail_closed=%s (fail-open)",
                key,
                fail_closed,
            )
            return True
        logger.warning(
            "rate_limit_redis_failed key=%s fail_closed=%s",
            key,
            fail_closed,
            exc_info=True,
        )
        return not fail_closed
