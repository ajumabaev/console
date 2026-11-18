"""Period query helpers for orders/analytics/overview."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal

from .exceptions import ClientError


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def parse_period(
    period: str | None,
    *,
    allow_all: bool = False,
    default: str = "7d",
) -> tuple[str, datetime | None]:
    value = (period or default).strip().lower()
    allowed = {"7d", "30d", "90d"}
    if allow_all:
        allowed = allowed | {"all"}
    if value not in allowed:
        raise ClientError("VALIDATION_ERROR", "Invalid period", 422)
    if value == "all":
        return value, None
    days = {"7d": 7, "30d": 30, "90d": 90}[value]
    return value, utc_now() - timedelta(days=days)


def iso_dt(value: datetime | None) -> str | None:
    if value is None:
        return None
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def pct_delta(current: Decimal | int | float | str, previous: Decimal | int | float | str) -> str:
    cur = Decimal(str(current))
    prev = Decimal(str(previous))
    if prev == 0:
        if cur == 0:
            return "0%"
        return "+100%"
    change = ((cur - prev) / prev) * Decimal("100")
    quantized = change.quantize(Decimal("0.1"))
    if quantized == 0:
        return "0%"
    sign = "+" if quantized > 0 else ""
    text = format(quantized, "f").rstrip("0").rstrip(".")
    return f"{sign}{text}%"
