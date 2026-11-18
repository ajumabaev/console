"""Money helpers — Decimal only, API exposes strings."""

from __future__ import annotations

from decimal import Decimal, InvalidOperation

from .exceptions import ClientError

ZERO = Decimal("0")
MONEY_QUANT = Decimal("0.01")


def parse_money(value: str | Decimal | int | None, *, field: str = "amount") -> Decimal:
    if value is None or value == "":
        raise ClientError("VALIDATION_ERROR", f"{field} is required", 422)
    try:
        amount = value if isinstance(value, Decimal) else Decimal(str(value).strip())
    except (InvalidOperation, ValueError) as exc:
        raise ClientError("VALIDATION_ERROR", f"Invalid {field}", 422) from exc
    if amount < ZERO:
        raise ClientError("VALIDATION_ERROR", f"{field} must be >= 0", 422)
    return amount.quantize(MONEY_QUANT)


def money_str(value: Decimal | int | str | None) -> str:
    if value is None:
        return "0"
    amount = value if isinstance(value, Decimal) else Decimal(str(value))
    quantized = amount.quantize(MONEY_QUANT)
    text = format(quantized, "f")
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    return text or "0"
