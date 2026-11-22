"""Yandex Geosuggest + Geocoder HTTP APIs (server-side keys)."""

from __future__ import annotations

import logging
from typing import Any

import httpx
from django.conf import settings

from .exceptions import ClientError

logger = logging.getLogger(__name__)

_SUGGEST_URL = "https://suggest-maps.yandex.ru/v1/suggest"
# Geocoder v1 supports separate `uri=` for Geosuggest URIs (ymapsbm1://…).
_GEOCODE_URL = "https://geocode-maps.yandex.ru/v1/"
# Tashkent city + near outskirts (lon,lat). Keep in sync with frontend tashkent-bounds.ts.
_TASHKENT_LL = "69.2797,41.3111"
_TASHKENT_SPN = "0.42,0.34"
_TASHKENT_BBOX = "69.10,41.15~69.48,41.48"
_TASHKENT_LAT_MIN = 41.15
_TASHKENT_LAT_MAX = 41.48
_TASHKENT_LNG_MIN = 69.10
_TASHKENT_LNG_MAX = 69.48
_TIMEOUT = 8.0
_USER_AGENT = "StoreBox/1.0"


def _inside_tashkent(lat: float, lng: float) -> bool:
    return (
        _TASHKENT_LAT_MIN <= lat <= _TASHKENT_LAT_MAX
        and _TASHKENT_LNG_MIN <= lng <= _TASHKENT_LNG_MAX
    )


def _suggest_key() -> str:
    return (getattr(settings, "YANDEX_GEOSUGGEST_API_KEY", "") or "").strip()


def _geocode_key() -> str:
    return (getattr(settings, "YANDEX_GEOCODER_API_KEY", "") or "").strip()


def places_configured() -> bool:
    return bool(_suggest_key() and _geocode_key())


def _lang(locale: str) -> str:
    code = (locale or "ru").strip().lower()[:2]
    if code == "en":
        return "en"
    if code == "uz":
        return "uz"
    return "ru"


def _is_suggest_uri(value: str) -> bool:
    text = (value or "").strip().lower()
    return text.startswith("ymapsbm1://") or text.startswith("yg://")


def suggest_places(
    *,
    query: str,
    locale: str = "ru",
    results: int = 8,
    ull_lat: float | None = None,
    ull_lng: float | None = None,
) -> list[dict[str, str]]:
    """Return [{title, subtitle, uri, value}] for delivery/pickup search (Tashkent only)."""
    key = _suggest_key()
    if not key:
        raise ClientError("PLACES_UNAVAILABLE", "Geosuggest is not configured", 503)
    text = (query or "").strip()
    if len(text) < 2:
        return []

    params = {
        "apikey": key,
        "text": text,
        "lang": _lang(locale),
        "results": str(max(1, min(int(results or 8), 10))),
        "print_address": "1",
        "attrs": "uri",
        "ll": _TASHKENT_LL,
        "spn": _TASHKENT_SPN,
        "bbox": _TASHKENT_BBOX,
        "strict_bounds": "1",
        "countries": "uz",
        "types": "geo",
    }
    if ull_lat is not None and ull_lng is not None:
        try:
            lat = float(ull_lat)
            lng = float(ull_lng)
        except (TypeError, ValueError):
            lat = lng = None  # type: ignore[assignment]
        if lat is not None and lng is not None and _inside_tashkent(lat, lng):
            params["ull"] = f"{lng},{lat}"
    try:
        with httpx.Client(timeout=_TIMEOUT) as client:
            resp = client.get(_SUGGEST_URL, params=params)
    except httpx.HTTPError:
        logger.exception("yandex_geosuggest_http_error")
        raise ClientError("PLACES_UNAVAILABLE", "Could not reach Geosuggest", 503) from None

    if resp.status_code in {401, 403}:
        logger.warning("yandex_geosuggest_forbidden status=%s", resp.status_code)
        raise ClientError("PLACES_UNAVAILABLE", "Geosuggest key rejected", 503)
    if resp.status_code == 429:
        raise ClientError("PLACES_RATE_LIMIT", "Too many place searches — try again", 429)
    if resp.status_code >= 400:
        logger.warning("yandex_geosuggest_bad_status status=%s body=%s", resp.status_code, resp.text[:200])
        raise ClientError("PLACES_UNAVAILABLE", "Geosuggest request failed", 503)

    try:
        payload = resp.json()
    except ValueError:
        raise ClientError("PLACES_UNAVAILABLE", "Invalid Geosuggest response", 503) from None

    rows = payload.get("results") if isinstance(payload, dict) else None
    if not isinstance(rows, list):
        return []

    out: list[dict[str, str]] = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        title_obj = row.get("title") if isinstance(row.get("title"), dict) else {}
        subtitle_obj = row.get("subtitle") if isinstance(row.get("subtitle"), dict) else {}
        title = str(title_obj.get("text") or "").strip()
        subtitle = str(subtitle_obj.get("text") or "").strip()
        uri = str(row.get("uri") or "").strip()
        address = row.get("address") if isinstance(row.get("address"), dict) else {}
        formatted = str(address.get("formatted_address") or "").strip()
        if not title and not formatted:
            continue
        display = title or formatted
        # Prefer human address for text-geocode fallback — never stash URI in value.
        value = formatted or " ".join(p for p in (title, subtitle) if p).strip() or display
        out.append(
            {
                "title": display,
                "subtitle": subtitle,
                "uri": uri,
                "value": value,
            }
        )
    return out


def _parse_geocode_payload(
    payload: dict[str, Any],
    *,
    label_fallback: str,
) -> dict[str, Any] | None:
    try:
        members = payload["response"]["GeoObjectCollection"]["featureMember"]
    except (KeyError, TypeError):
        return None
    if not isinstance(members, list) or not members:
        return None
    try:
        geo = members[0]["GeoObject"]
        pos = str(geo["Point"]["pos"]).strip()  # "lon lat"
        lon_s, lat_s = pos.split()
        lat = float(lat_s)
        lng = float(lon_s)
        meta = geo.get("metaDataProperty", {}).get("GeocoderMetaData", {})
        label = str(meta.get("text") or geo.get("name") or label_fallback).strip()
    except (KeyError, TypeError, ValueError, IndexError):
        return None
    if not _inside_tashkent(lat, lng):
        logger.info(
            "yandex_geocoder_outside_tashkent lat=%s lng=%s label=%s",
            lat,
            lng,
            (label or "")[:80],
        )
        return None
    return {"lat": lat, "lng": lng, "label": label}


def geocode_place(*, query: str = "", uri: str = "", locale: str = "ru") -> dict[str, Any] | None:
    """Resolve text or suggest uri → {lat, lng, label}.

    Geosuggest URIs must be sent as the Geocoder `uri` param (not `geocode`).
    """
    key = _geocode_key()
    if not key:
        raise ClientError("PLACES_UNAVAILABLE", "Geocoder is not configured", 503)

    uri_value = (uri or "").strip()
    query_value = (query or "").strip()
    if not uri_value and _is_suggest_uri(query_value):
        uri_value = query_value
        query_value = ""
    if uri_value and not _is_suggest_uri(uri_value) and not query_value:
        # Non-URI accidentally passed as uri — treat as text.
        query_value = uri_value
        uri_value = ""

    if not uri_value and not query_value:
        return None

    # Geocoder uses lang like ru_RU.
    lang = {"en": "en_US", "uz": "uz_UZ"}.get(_lang(locale), "ru_RU")
    label_fallback = query_value or uri_value

    def _request(params: dict[str, str]) -> dict[str, Any] | None:
        try:
            with httpx.Client(timeout=_TIMEOUT) as client:
                resp = client.get(_GEOCODE_URL, params=params)
        except httpx.HTTPError:
            logger.exception("yandex_geocoder_http_error")
            raise ClientError("PLACES_UNAVAILABLE", "Could not reach Geocoder", 503) from None

        if resp.status_code in {401, 403}:
            logger.warning("yandex_geocoder_forbidden status=%s", resp.status_code)
            raise ClientError("PLACES_UNAVAILABLE", "Geocoder key rejected", 503)
        if resp.status_code == 429:
            raise ClientError("PLACES_RATE_LIMIT", "Too many geocode requests — try again", 429)
        if resp.status_code >= 400:
            logger.warning(
                "yandex_geocoder_bad_status status=%s body=%s",
                resp.status_code,
                resp.text[:200],
            )
            raise ClientError("PLACES_UNAVAILABLE", "Geocoder request failed", 503)

        try:
            payload = resp.json()
        except ValueError:
            raise ClientError("PLACES_UNAVAILABLE", "Invalid Geocoder response", 503) from None
        if not isinstance(payload, dict):
            return None
        return _parse_geocode_payload(payload, label_fallback=label_fallback)

    if uri_value:
        hit = _request(
            {
                "apikey": key,
                "uri": uri_value,
                "format": "json",
                "lang": lang,
                "results": "1",
            }
        )
        if hit is not None:
            return hit
        logger.info("yandex_geocoder_uri_empty uri=%s", uri_value[:120])
        # Fall through to text if caller also provided an address.
        if not query_value or _is_suggest_uri(query_value):
            return None

    # Tashkent window: bbox + rspn=1; post-filter still rejects outside city.
    hit = _request(
        {
            "apikey": key,
            "geocode": query_value,
            "format": "json",
            "lang": lang,
            "results": "1",
            "ll": _TASHKENT_LL,
            "spn": _TASHKENT_SPN,
            "bbox": _TASHKENT_BBOX,
            "rspn": "1",
        }
    )
    if hit is None:
        logger.info("yandex_geocoder_text_empty q=%s", query_value[:120])
    return hit
