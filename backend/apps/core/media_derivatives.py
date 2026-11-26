"""Pre-sized WebP derivatives in R2/local storage — CDN serves static files (no edge resize)."""

from __future__ import annotations

import logging
from io import BytesIO
from typing import TYPE_CHECKING, Any

from django.conf import settings
from django.core.files.base import ContentFile

if TYPE_CHECKING:
    from .models import MediaAsset

logger = logging.getLogger(__name__)

# Widths exposed to the API / frontend presets (thumb, cart, grid, PDP).
COVER_VARIANT_WIDTHS: tuple[int, ...] = (96, 192, 384, 1080)

def derivative_object_key(master_key: str, width: int) -> str:
    """`library/.../uuid.jpg` → `library/.../uuid_w384.webp`."""
    key = (master_key or "").strip().lstrip("/")
    if not key or "." not in key:
        return f"{key}_w{width}.webp" if key else ""
    stem, _ext = key.rsplit(".", 1)
    return f"{stem}_w{width}.webp"


def variant_urls_from_keys(
    keys: dict[str, str] | None,
    *,
    absolute: bool = False,
) -> dict[str, str]:
    """Map width string → public URL for each derivative object key."""
    from config.storage_backends import public_cdn_url

    if not keys:
        return {}
    use_r2 = getattr(settings, "USE_R2_MEDIA", False)
    origin = (getattr(settings, "PUBLIC_ORIGIN", "") or "").rstrip("/")
    media_prefix = (settings.MEDIA_URL or "/media/").rstrip("/")
    out: dict[str, str] = {}
    for width, obj_key in keys.items():
        clean = (obj_key or "").strip().lstrip("/")
        if not clean:
            continue
        if use_r2:
            # Keys come from DB after upload — skip HEAD; CDN 404 only if backfill pending.
            url = public_cdn_url(clean) or ""
            if not url:
                rel = f"{media_prefix}/{clean}"
                url = f"{origin}{rel}" if absolute and origin else rel
        else:
            rel = f"{media_prefix}/{clean}"
            url = f"{origin}{rel}" if absolute and origin else rel
        if url:
            out[str(width)] = url
    return out


def media_asset_variant_urls(asset: MediaAsset | None, *, absolute: bool = False) -> dict[str, str]:
    if asset is None or not getattr(asset, "derivative_keys", None):
        return {}
    raw = asset.derivative_keys or {}
    if not isinstance(raw, dict):
        return {}
    return variant_urls_from_keys(raw, absolute=absolute)


def _render_webp_square(img, edge: int) -> bytes:
    from PIL import Image

    copy = img.copy()
    if max(copy.size) != edge:
        copy = copy.resize((edge, edge), Image.Resampling.BILINEAR)
    buf = BytesIO()
    if copy.mode not in ("RGB", "RGBA"):
        copy = copy.convert("RGBA" if "A" in copy.mode else "RGB")
    if copy.mode == "RGBA":
        copy.save(buf, format="WEBP", quality=82, method=4)
    else:
        copy.save(buf, format="WEBP", quality=82, method=4)
    return buf.getvalue()


def _load_master_image(asset: MediaAsset):
    from PIL import Image

    if not asset.file:
        return None
    try:
        with asset.file.open("rb") as fh:
            img = Image.open(fh)
            img.load()
            if img.mode in ("RGBA", "P"):
                return img.convert("RGBA")
            return img.convert("RGB")
    except Exception as exc:
        logger.warning("derivative_load_failed asset=%s err=%s", asset.pk, exc)
        return None


def _save_derivative(storage, key: str, body: bytes) -> None:
    content = ContentFile(body)
    content.name = key.rsplit("/", 1)[-1]
    storage.save(key, content)


def ensure_media_derivatives(asset: MediaAsset, *, force: bool = False) -> dict[str, str]:
    """
    Write missing WebP derivatives next to the master object.
    Persists keys on `asset.derivative_keys` (no extra R2 HEAD on reads).
    """
    from .models import MediaKind

    if asset.kind != MediaKind.IMAGE or not asset.file:
        return {}
    master_key = (asset.file.name or "").strip().lstrip("/")
    if not master_key:
        return {}

    existing = dict(asset.derivative_keys or {}) if isinstance(asset.derivative_keys, dict) else {}
    if not force and all(str(w) in existing for w in COVER_VARIANT_WIDTHS):
        return existing

    img = _load_master_image(asset)
    if img is None:
        return existing

    try:
        from PIL import Image

        if img.mode == "RGBA":
            pass
        elif img.mode != "RGB":
            img = img.convert("RGB")
        w, h = img.size
        side = min(w, h)
        if w != h:
            left = (w - side) // 2
            top = (h - side) // 2
            img = img.crop((left, top, left + side, top + side))

        storage = asset.file.storage
        updated = dict(existing)
        for width in COVER_VARIANT_WIDTHS:
            wkey = str(width)
            obj_key = derivative_object_key(master_key, width)
            if not force and wkey in updated and updated[wkey] == obj_key:
                if storage.exists(obj_key):
                    continue
            try:
                body = _render_webp_square(img, width)
                if storage.exists(obj_key) and not force:
                    updated[wkey] = obj_key
                    continue
                _save_derivative(storage, obj_key, body)
                updated[wkey] = obj_key
            except Exception as exc:
                logger.warning(
                    "derivative_save_failed asset=%s width=%s err=%s",
                    asset.pk,
                    width,
                    exc,
                )
        if updated != existing:
            asset.derivative_keys = updated
            asset.save(update_fields=["derivative_keys", "updated_at"])
        return updated