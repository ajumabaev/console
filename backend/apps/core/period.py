"""Period query helpers for orders/analytics/overview."""

from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from zoneinfo import ZoneInfo

from .exceptions import ClientError


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def normalize_period_key(
    period: str | None,
    *,
    allow_all: bool = False,
    default: str = "7d",
) -> str:
    value = (period or default).strip().lower()
    allowed = {"7d", "30d", "90d"}
    if allow_all:
        allowed = allowed | {"all"}
    if value not in allowed:
        raise ClientError("VALIDATION_ERROR", "Invalid period", 422)
    return value


def calendar_day_bounds(
    day: date,
    *,
    tz: ZoneInfo,
) -> tuple[datetime, datetime]:
    """UTC `[since, until)` for one local calendar day."""
    since = datetime.combine(day, time.min, tzinfo=tz).astimezone(timezone.utc)
    until = datetime.combine(day + timedelta(days=1), time.min, tzinfo=tz).astimezone(
        timezone.utc
    )
    return since, until


def reporting_day_comparison_bounds(
    tz: ZoneInfo,
) -> tuple[datetime, datetime, datetime, datetime]:
    """Today and yesterday in `tz` — for overview KPI deltas (day over day)."""
    today = utc_now().astimezone(tz).date()
    yesterday = today - timedelta(days=1)
    today_since, today_until = calendar_day_bounds(today, tz=tz)
    y_since, y_until = calendar_day_bounds(yesterday, tz=tz)
    return today_since, today_until, y_since, y_until


def analytics_period_bounds(
    period: str | None,
    *,
    tz: ZoneInfo,
    default: str = "7d",
) -> tuple[str, datetime, datetime, datetime, datetime, int, date]:
    """
    Rolling window ending **today** in `tz` (inclusive calendar days).
    Returns UTC-aware (since, until) for queries and first_day for chart labels.
    """
    period_key = normalize_period_key(period, allow_all=False, default=default)
    days = {"7d": 7, "30d": 30, "90d": 90}[period_key]
    now_local = utc_now().astimezone(tz)
    last_day = now_local.date()
    first_day = last_day - timedelta(days=days - 1)
    since = datetime.combine(first_day, time.min, tzinfo=tz).astimezone(timezone.utc)
    until = datetime.combine(last_day + timedelta(days=1), time.min, tzinfo=tz).astimezone(
        timezone.utc
    )
    prev_until = since
    prev_since = since - timedelta(days=days)
    return period_key, since, until, prev_since, prev_until, days, first_day


def period_filter_bounds(
    period: str | None,
    *,
    tz: ZoneInfo,
    allow_all: bool = False,
    default: str = "all",
) -> tuple[str, datetime | None, datetime | None]:
    """List filters: period key + optional UTC since/until for the calendar window."""
    period_key = normalize_period_key(period, allow_all=allow_all, default=default)
    if period_key == "all":
        return period_key, None, None
    _, since, until, _, _, _, _ = analytics_period_bounds(period, tz=tz, default=period_key)
    return period_key, since, until


def parse_period(
    period: str | None,
    *,
    allow_all: bool = False,
    default: str = "7d",
) -> tuple[str, datetime | None]:
    """Legacy helper — prefer period_filter_bounds with explicit tz."""
    period_key = normalize_period_key(period, allow_all=allow_all, default=default)
    if period_key == "all":
        return period_key, None
    days = {"7d": 7, "30d": 30, "90d": 90}[period_key]
    return period_key, utc_now() - timedelta(days=days)


def iso_dt(value: datetime | None) -> str | None:
    if value is None:
        return None
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def period_share_pct(
    part: Decimal | int | float | str,
    whole: Decimal | int | float | str,
) -> str:
    """Share of `part` within `whole` (overview KPI chip vs period total, not DoD)."""
    cur = Decimal(str(part))
    total = Decimal(str(whole))
    if total <= 0:
        if cur <= 0:
            return "0%"
        return "100%"
    pct = (cur / total) * Decimal("100")
    quantized = pct.quantize(Decimal("0.1"))
    if quantized == 0:
        return "0%"
    text = format(quantized, "f").rstrip("0").rstrip(".")
    return f"{text}%"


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