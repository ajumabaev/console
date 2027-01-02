"""StarPay ops SSE fan-out. One process-level stream; browsers subscribe in-process.

Console never connects to StarPay Redis. The daemon thread holds a single HTTP
stream to StarPay /api/internal/ops/events and copies data frames to local queues.
"""

from __future__ import annotations

import logging
import queue
import sys
import threading
import time
from collections.abc import Iterator

import httpx
from django.conf import settings

logger = logging.getLogger(__name__)

CONNECT_TIMEOUT_SECONDS = 5.0
READ_TIMEOUT_SECONDS = 110.0
RECONNECT_PAUSE_SECONDS = 1.5
BROWSER_STREAM_CAP = 8
HEARTBEAT_SECONDS = 5.0
MAX_DURATION_SECONDS = 90.0
CLIENT_RETRY_MS = 30_000
QUEUE_MAX = 64
LISTEN_TIMEOUT_SECONDS = 1.0

_lock = threading.Lock()
_subscribers: list[queue.Queue] = []
_thread: threading.Thread | None = None
_browser_streams = 0
_stream_generation: dict[int, int] = {}
_upstream_ready = False
UPSTREAM_WAIT_SECONDS = 5.0

_BLOCKED_COMMANDS = frozenset({"migrate", "collectstatic", "makemigrations", "compilemessages"})


def _web_worker_allowed() -> bool:
    args = {str(arg).lower() for arg in sys.argv}
    return args.isdisjoint(_BLOCKED_COMMANDS)


def open_browser_stream(user_id: int) -> int | None:
    """One live stream per user. A new request replaces the previous one instead of returning busy."""
    global _browser_streams
    with _lock:
        current = _stream_generation.get(user_id)
        if current is not None:
            generation = current + 1
            _stream_generation[user_id] = generation
            return generation
        if _browser_streams >= BROWSER_STREAM_CAP:
            return None
        _browser_streams += 1
        _stream_generation[user_id] = 1
        return 1


def browser_stream_current(user_id: int, generation: int) -> bool:
    with _lock:
        return _stream_generation.get(user_id) == generation


def close_browser_stream(user_id: int, generation: int) -> None:
    global _browser_streams
    with _lock:
        if _stream_generation.get(user_id) != generation:
            return
        _stream_generation.pop(user_id, None)
        _browser_streams = max(0, _browser_streams - 1)


def reset_browser_streams() -> None:
    global _browser_streams
    with _lock:
        _stream_generation.clear()
        _browser_streams = 0


def acquire_browser_slot() -> bool:
    """Test helper: occupy one anonymous seat. Prefer open_browser_stream."""
    return open_browser_stream(-(browser_stream_count() + 1)) is not None


def release_browser_slot() -> None:
    """Test helper: drop the newest anonymous seat."""
    with _lock:
        anonymous = [user_id for user_id in _stream_generation if user_id < 0]
    if not anonymous:
        return
    user_id = max(anonymous)
    close_browser_stream(user_id, _stream_generation.get(user_id, 0))


def browser_stream_count() -> int:
    with _lock:
        return _browser_streams


def subscribe() -> queue.Queue:
    frames: queue.Queue = queue.Queue(maxsize=QUEUE_MAX)
    with _lock:
        _subscribers.append(frames)
        _ensure_thread_locked()
    return frames


def unsubscribe(frames: queue.Queue) -> None:
    with _lock:
        if frames in _subscribers:
            _subscribers.remove(frames)


def _ensure_thread_locked() -> None:
    global _thread
    if not _web_worker_allowed():
        return
    if _thread is not None and _thread.is_alive():
        return
    _thread = threading.Thread(target=_run_upstream, name="ops-events", daemon=True)
    _thread.start()


def _fanout(frame: str) -> None:
    with _lock:
        targets = list(_subscribers)
    for frames in targets:
        try:
            frames.put_nowait(frame)
        except queue.Full:
            try:
                frames.get_nowait()
            except queue.Empty:
                pass
            try:
                frames.put_nowait(frame)
            except queue.Full:
                logger.debug("ops_events_subscriber_queue_full")


def _is_data_frame(block: str) -> bool:
    for line in block.splitlines():
        if line.startswith("data:"):
            return True
        if line.startswith("event:"):
            return False
    return False


def _set_upstream_ready(ready: bool) -> None:
    global _upstream_ready
    with _lock:
        _upstream_ready = ready


def upstream_ready() -> bool:
    with _lock:
        return _upstream_ready


def _run_upstream() -> None:
    timeout = httpx.Timeout(
        connect=CONNECT_TIMEOUT_SECONDS,
        read=READ_TIMEOUT_SECONDS,
        write=10.0,
        pool=5.0,
    )
    while True:
        had_stream = False
        base = (getattr(settings, "STARPAY_INTERNAL_URL", "") or "").rstrip("/")
        token = getattr(settings, "STARPAY_OPS_TOKEN", "") or ""
        if not base or not token:
            logger.warning("ops_events_upstream_not_configured")
            _set_upstream_ready(False)
            time.sleep(RECONNECT_PAUSE_SECONDS)
            continue
        url = f"{base}/api/internal/ops/events"
        headers = {
            "X-Internal-Token": token,
            "Host": "127.0.0.1",
            "Accept": "text/event-stream",
        }
        try:
            with httpx.Client(timeout=timeout) as client:
                with client.stream("GET", url, headers=headers) as response:
                    if response.status_code != 200:
                        logger.warning(
                            "ops_events_upstream_status status=%s",
                            response.status_code,
                        )
                        _set_upstream_ready(False)
                        time.sleep(RECONNECT_PAUSE_SECONDS)
                        continue
                    had_stream = True
                    _set_upstream_ready(True)
                    buffer = ""
                    for chunk in response.iter_text():
                        if not chunk:
                            continue
                        buffer += chunk
                        while "\n\n" in buffer:
                            block, buffer = buffer.split("\n\n", 1)
                            if _is_data_frame(block):
                                _fanout(block + "\n\n")
        except Exception:
            logger.debug("ops_events_upstream_dropped", exc_info=True)
        _set_upstream_ready(False)
        if had_stream:
            _fanout(_sse_event("reconnect", {"ok": True, "reason": "upstream"}))
        time.sleep(RECONNECT_PAUSE_SECONDS)


def _sse_event(event: str, data: dict) -> str:
    import json

    return f"event: {event}\ndata: {json.dumps(data, default=str)}\n\n"


def iter_ops_browser_stream(is_current=None) -> Iterator[str]:
    """Yield browser SSE frames for up to MAX_DURATION_SECONDS."""
    frames = subscribe()
    started = time.monotonic()
    last_beat = time.monotonic()

    def replaced() -> bool:
        return is_current is not None and not is_current()

    try:
        yield f"retry: {CLIENT_RETRY_MS}\n\n"
        wait_until = time.monotonic() + UPSTREAM_WAIT_SECONDS
        while not upstream_ready() and time.monotonic() < wait_until:
            if replaced():
                return
            time.sleep(0.2)
        if replaced():
            return
        if not upstream_ready():
            yield _sse_event("error", {"ok": False})
            return
        yield _sse_event("connected", {"ok": True, "retry_ms": CLIENT_RETRY_MS})
        while True:
            if replaced():
                return
            if time.monotonic() - started >= MAX_DURATION_SECONDS:
                yield _sse_event("reconnect", {"ok": True, "reason": "max_duration"})
                break
            try:
                frame = frames.get(timeout=LISTEN_TIMEOUT_SECONDS)
            except queue.Empty:
                frame = ""
            if frame:
                yield frame
                last_beat = time.monotonic()
                continue
            now = time.monotonic()
            if now - last_beat >= HEARTBEAT_SECONDS:
                yield ": heartbeat\n\n"
                last_beat = now
    except GeneratorExit:
        raise
    except Exception:
        logger.debug("ops_browser_stream_ended", exc_info=True)
        yield _sse_event("error", {"ok": False})
    finally:
        unsubscribe(frames)
