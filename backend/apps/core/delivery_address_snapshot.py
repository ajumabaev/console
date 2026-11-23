"""Freeze courier address payloads on orders (street + structured details + coords)."""

from __future__ import annotations

from typing import Any


def _clean_str(value: Any, *, max_len: int) -> str:
    return str(value or "").strip()[:max_len]


def delivery_address_meta_from_shipping(shipping: dict[str, Any] | None) -> dict[str, Any]:
    if not isinstance(shipping, dict):
        return {}
    lat_raw = shipping.get("lat")
    lng_raw = shipping.get("lng")
    lat = float(lat_raw) if lat_raw is not None and str(lat_raw).strip() else None
    lng = float(lng_raw) if lng_raw is not None and str(lng_raw).strip() else None
    if lat is not None and not (-90 <= lat <= 90):
        lat = None
    if lng is not None and not (-180 <= lng <= 180):
        lng = None

    meta = {
        "line1": _clean_str(
            shipping.get("line1") or shipping.get("address") or shipping.get("label"), max_len=280
        ),
        "city": _clean_str(shipping.get("city"), max_len=64),
        "apartment": _clean_str(shipping.get("apartment"), max_len=32),
        "entrance": _clean_str(shipping.get("entrance"), max_len=16),
        "floor": _clean_str(shipping.get("floor"), max_len=16),
        "intercom_code": _clean_str(
            shipping.get("intercom_code") or shipping.get("intercom"), max_len=24
        ),
        "courier_comment": _clean_str(
            shipping.get("courier_comment") or shipping.get("comment"), max_len=280
        ),
    }
    if lat is not None and lng is not None:
        meta["lat"] = lat
        meta["lng"] = lng
    label = _clean_str(shipping.get("label"), max_len=280)
    if label and label != meta["line1"]:
        meta["label"] = label
    return {k: v for k, v in meta.items() if v not in ("", None)}


def compose_delivery_address_line(shipping: dict[str, Any] | None) -> str:
    """Short one-line summary for lists / legacy `delivery_address` column."""
    if not isinstance(shipping, dict):
        return ""
    parts = [
        str(
            shipping.get("line1")
            or shipping.get("branch_address")
            or shipping.get("address")
            or shipping.get("label")
            or ""
        ).strip(),
        str(shipping.get("city") or "").strip(),
    ]
    return ", ".join(part for part in parts if part)[:512]


def delivery_map_url(meta: dict[str, Any] | None) -> str | None:
    if not isinstance(meta, dict):
        return None
    lat = meta.get("lat")
    lng = meta.get("lng")
    try:
        lat_f = float(lat)
        lng_f = float(lng)
    except (TypeError, ValueError):
        return None
    return f"https://yandex.com/maps/?pt={lng_f},{lat_f}&z=17&l=map"