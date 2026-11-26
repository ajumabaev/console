"""Pre-sized WebP derivatives in R2/local storage — CDN serves static files (no edge resize)."""

from __future__ import annotations

import logging
import re
from io import BytesIO
from typing import TYPE_CHECKING
from urllib.parse import urlsplit

from django.conf import settings
from django.core.files.base import ContentFile

if TYPE_CHECKING:
    from .models import MediaAsset

logger = logging.getLogger(__name__)

# Widths exposed to the API / frontend presets (thumb, cart, grid, PDP).
COVER_VARIANT_WIDTHS: tuple[int, ...] = (96, 192, 384, 1080)

_VARIANT_NAME_RE = re.compile(r"_w\d+\.webp$")


def derivative_object_key(master_key: str, width: int) -> str:
    """`library/.../uuid.jpg` → `library/.../uuid_w384.webp`."""
    key = (master_key or "").strip().lstrip("/")
    if not key:
        return ""
    if "." not in key.rsplit("/", 1)[-1]:
        return f"{key}_w{width}.webp"
    stem, _ext = key.rsplit(".", 1)
    return f"{stem}_w{width}.webp"


def _object_url(clean_key: str, *, absolute: bool) -> str:
    from config.storage_backends import public_cdn_url

    if getattr(settings, "USE_R2_MEDIA", False):
        url = public_cdn_url(clean_key)
        if url:
            return url
    origin = (getattr(settings, "PUBLIC_ORIGIN", "") or "").rstrip("/")
    rel = f"{(settings.MEDIA_URL or '/media/').rstrip('/')}/{clean_key}"
    return f"{origin}{rel}" if absolute and origin else rel


def variant_urls_from_keys(
    keys: dict[str, str] | None,
    *,
    absolute: bool = False,
) -> dict[str, str]:
    """Map width string → public URL (keys come from DB after a successful write — no HEAD)."""
    if not keys:
        return {}
    out: dict[str, str] = {}
    for width, obj_key in keys.items():
        clean = (obj_key or "").strip().lstrip("/")
        if not clean:
            continue
        url = _object_url(clean, absolute=absolute)
        if url:
            out[str(width)] = url
    return out


_RASTER_EXTENSIONS = (".jpg", ".jpeg", ".png", ".webp")


def variant_urls_for_stored_url(url: str | None) -> dict[str, str]:
    """
    Variant URLs for a stored library URL (order line snapshots keep only the master URL).
    Not verified against storage — clients must fall back to the master on 404.
    """
    raw = (url or "").strip()
    if not raw:
        return {}
    parts = urlsplit(raw)
    path = parts.path.lstrip("/")
    media_prefix = (settings.MEDIA_URL or "/media/").strip("/")
    url_prefix = ""
    if media_prefix and path.startswith(f"{media_prefix}/"):
        path = path[len(media_prefix) + 1 :]
        url_prefix = f"{media_prefix}/"
    if not path.startswith("library/"):
        return {}
    name = path.rsplit("/", 1)[-1].lower()
    if not name.endswith(_RASTER_EXTENSIONS) or _VARIANT_NAME_RE.search(name):
        return {}
    origin = f"{parts.scheme}://{parts.netloc}" if parts.netloc else ""
    return {
        str(width): f"{origin}/{url_prefix}{derivative_object_key(path, width)}"
        for width in COVER_VARIANT_WIDTHS
    }


def media_asset_variant_urls(asset: MediaAsset | None, *, absolute: bool = False) -> dict[str, str]:
    if asset is None:
        return {}
    raw = getattr(asset, "derivative_keys", None)
    if not raw or not isinstance(raw, dict):
        return {}
    return variant_urls_from_keys(raw, absolute=absolute)


def _render_webp_square(img, edge: int) -> bytes:
    from PIL import Image

    target = min(edge, max(img.size))
    copy = img if max(img.size) == target else img.resize((target, target), Image.Resampling.LANCZOS)
    buf = BytesIO()
    copy.save(buf, format="WEBP", quality=82, method=4)
    return buf.getvalue()


def _load_master_square(asset: MediaAsset):
    from PIL import Image

    try:
        with asset.file.open("rb") as fh:
            img = Image.open(fh)
            img.load()
    except Exception as exc:
        logger.warning("derivative_load_failed asset=%s err=%s", asset.pk, exc)
        return None
    img = img.convert("RGBA") if img.mode in ("RGBA", "LA", "P") else img.convert("RGB")
    w, h = img.size
    if w != h:
        side = min(w, h)
        left = (w - side) // 2
        top = (h - side) // 2
        img = img.crop((left, top, left + side, top + side))
    return img


def ensure_media_derivatives(asset: MediaAsset, *, force: bool = False) -> dict[str, str]:
    """
    Write missing WebP derivatives next to the master object.
    Persists the stored keys on `asset.derivative_keys` so reads never HEAD the bucket.
    """
    from .models import MediaKind

    if asset.kind != MediaKind.IMAGE or not asset.file:
        return {}
    master_key = (asset.file.name or "").strip().lstrip("/")
    if not master_key:
        return {}

    existing = dict(asset.derivative_keys) if isinstance(asset.derivative_keys, dict) else {}
    missing = [w for w in COVER_VARIANT_WIDTHS if force or str(w) not in existing]
    if not missing:
        return existing

    img = _load_master_square(asset)
    if img is None:
        return existing

    storage = asset.file.storage
    updated = dict(existing)
    for width in missing:
        obj_key = derivative_object_key(master_key, width)
        try:
            if storage.exists(obj_key):
                if not force:
                    updated[str(width)] = obj_key
                    continue
                storage.delete(obj_key)
            content = ContentFile(_render_webp_square(img, width))
            saved = storage.save(obj_key, content)
            updated[str(width)] = (saved or obj_key).lstrip("/")
        except Exception as exc:
            logger.warning(
                "derivative_save_failed asset=%s width=%s err=%s",
                asset.pk,
                width,
                exc,
            )
    img.close()

    if updated != existing:
        asset.derivative_keys = updated
        asset.save(update_fields=["derivative_keys", "updated_at"])
    return updated