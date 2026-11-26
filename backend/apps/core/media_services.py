"""MediaAsset create/dedupe and product cover URL helpers — store-scoped."""

from __future__ import annotations

import hashlib
import logging
import struct
from typing import Any
from uuid import UUID

from django.conf import settings
from django.core.files.uploadedfile import UploadedFile
from django.db import IntegrityError, transaction

from .exceptions import ClientError
from .models import MediaAsset, Product, Store, User

logger = logging.getLogger(__name__)

# Product covers stored as 1:1 center crop (market grids + PDP are aspect-square).
_MAX_COVER_EDGE = 1200


def _read_upload_head(upload: UploadedFile, nbytes: int = 262_144) -> bytes:
    if hasattr(upload, "seek"):
        upload.seek(0)
    chunk = upload.read(nbytes) if hasattr(upload, "read") else b""
    if hasattr(upload, "seek"):
        upload.seek(0)
    return chunk or b""


def read_image_dimensions(upload: UploadedFile) -> tuple[int | None, int | None]:
    """Best-effort PNG/JPEG size from file header (no Pillow dependency)."""
    data = _read_upload_head(upload)
    if len(data) >= 24 and data[:8] == b"\x89PNG\r\n\x1a\n":
        width, height = struct.unpack(">II", data[16:24])
        return int(width), int(height)
    if len(data) >= 4 and data[:2] == b"\xff\xd8":
        i = 2
        while i + 9 < len(data):
            if data[i] != 0xFF:
                i += 1
                continue
            marker = data[i + 1]
            if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
                height, width = struct.unpack(">HH", data[i + 5 : i + 9])
                return int(width), int(height)
            if marker == 0xD9 or marker == 0xDA:
                break
            if i + 4 > len(data):
                break
            length = struct.unpack(">H", data[i + 2 : i + 4])[0]
            i += 2 + length
    return None, None


def _cover_upload_needs_processing(upload: UploadedFile) -> bool:
    """Skip Pillow when the browser already sent a square cover within size limits."""
    width, height = read_image_dimensions(upload)
    if not width or not height:
        return True
    if width != height:
        return True
    return max(width, height) > _MAX_COVER_EDGE


def _square_crop_upload(upload: UploadedFile) -> UploadedFile:
    """Center-crop raster product uploads to 1:1 before storage."""
    if not _cover_upload_needs_processing(upload):
        return upload
    from io import BytesIO

    from django.core.files.uploadedfile import InMemoryUploadedFile

    try:
        from PIL import Image
    except ImportError:
        return upload

    if hasattr(upload, "seek"):
        upload.seek(0)
    raw = upload.read() if hasattr(upload, "read") else b""
    if hasattr(upload, "seek"):
        upload.seek(0)
    if not raw:
        return upload

    try:
        with Image.open(BytesIO(raw)) as img:
            img = img.convert("RGBA") if img.mode in ("RGBA", "P") else img.convert("RGB")
            w, h = img.size
            side = min(w, h)
            left = (w - side) // 2
            top = (h - side) // 2
            cropped = img.crop((left, top, left + side, top + side))
            if max(cropped.size) > _MAX_COVER_EDGE:
                cropped = cropped.resize(
                    (_MAX_COVER_EDGE, _MAX_COVER_EDGE),
                    Image.Resampling.BILINEAR,
                )

            buf = BytesIO()
            name = (getattr(upload, "name", "") or "product.jpg").strip()
            ext = name.rsplit(".", 1)[-1].lower() if "." in name else "jpg"
            if ext == "png":
                if cropped.mode not in ("RGBA", "RGB"):
                    cropped = cropped.convert("RGBA")
                cropped.save(buf, format="PNG", compress_level=6)
                content_type = "image/png"
                filename = name if "." in name else "product.png"
            else:
                if cropped.mode == "RGBA":
                    cropped = cropped.convert("RGB")
                cropped.save(buf, format="JPEG", quality=88, optimize=False)
                content_type = "image/jpeg"
                filename = (
                    name
                    if name.lower().endswith((".jpg", ".jpeg"))
                    else f"{name.rsplit('.', 1)[0] if '.' in name else name}.jpg"
                )

            buf.seek(0)
            return InMemoryUploadedFile(
                buf,
                upload.field_name if hasattr(upload, "field_name") else None,
                filename,
                content_type,
                buf.getbuffer().nbytes,
                None,
            )
    except Exception:
        if hasattr(upload, "seek"):
            upload.seek(0)
        return upload


def serialize_media_asset(asset: MediaAsset | None, *, absolute: bool = False) -> dict[str, Any]:
    from .media_derivatives import media_asset_variant_urls

    if asset is None:
        return {}
    url = media_asset_url(asset, absolute=absolute)
    variants = media_asset_variant_urls(asset, absolute=absolute)
    if not variants:
        _schedule_missing_derivatives(asset)
    payload: dict[str, Any] = {
        "id": str(asset.id),
        "url": url,
    }
    if variants:
        payload["variants"] = variants
    return payload


_DERIVATIVE_RETRY_SECONDS = 600


def _schedule_missing_derivatives(asset: MediaAsset) -> None:
    """Self-heal legacy library images: the first catalog read queues WebP variants (throttled)."""
    from django.core.cache import cache

    from .models import MediaKind

    if asset.kind != MediaKind.IMAGE or not asset.file:
        return
    try:
        if not cache.add(f"media:deriv:queued:{asset.pk}", 1, _DERIVATIVE_RETRY_SECONDS):
            return
        from .tasks import build_media_derivatives_task

        build_media_derivatives_task.delay(str(asset.pk))
    except Exception:  # noqa: BLE001 — never break a read because the broker/cache is down
        logger.warning("schedule_media_derivatives_failed asset_id=%s", asset.pk, exc_info=True)


def _sha256_upload(upload: UploadedFile) -> str:
    digest = hashlib.sha256()
    if hasattr(upload, "seek"):
        upload.seek(0)
    for chunk in upload.chunks():
        digest.update(chunk)
    if hasattr(upload, "seek"):
        upload.seek(0)
    return digest.hexdigest()


def _media_object_key(asset: MediaAsset) -> str:
    return (asset.file.name or "").strip().lstrip("/")


def media_asset_url(asset: MediaAsset | None, *, absolute: bool = False) -> str:
    """Public URL for a library asset — CDN key must match R2 object path (file.name)."""
    if asset is None:
        return ""
    ext = (asset.external_url or "").strip()
    if not asset.file:
        return ext
    key = _media_object_key(asset)
    if not key:
        return ext

    from config.storage_backends import public_cdn_url, public_object_in_r2

    # One cached existence check — the CDN URL is built from the DB key, never from storage.url().
    if getattr(settings, "USE_R2_MEDIA", False) and public_object_in_r2(key):
        cdn = public_cdn_url(key)
        if cdn:
            return cdn
        try:
            url = (asset.file.url or "").strip()
        except ValueError:
            url = ""
        if url.startswith(("http://", "https://")):
            return url

    rel = f"{(settings.MEDIA_URL or '/media/').rstrip('/')}/{key}"
    if absolute:
        origin = (getattr(settings, "PUBLIC_ORIGIN", "") or "").rstrip("/")
        return f"{origin}{rel}" if origin else rel
    return rel


def product_cover_url(product: Product | None, *, absolute: bool = False) -> str:
    """Absolute/relative cover URL, or empty string when missing."""
    if product is None:
        return ""
    cover = getattr(product, "cover", None)
    if cover is not None and getattr(cover, "store_id", None) not in (None, product.store_id):
        return ""
    if cover is None and getattr(product, "cover_id", None):
        # Fallback if cover not select_related — never resolve another store's asset.
        cover = MediaAsset.objects.filter(
            pk=product.cover_id,
            store_id=product.store_id,
        ).first()
    return media_asset_url(cover, absolute=absolute)


def user_photo_url(user: User | None, *, absolute: bool = False) -> str:
    """Profile photo URL from MediaAsset FK, falling back to legacy photo_url."""
    if user is None:
        return ""
    photo = getattr(user, "photo", None)
    if photo is None and getattr(user, "photo_id", None):
        photo = MediaAsset.objects.filter(pk=user.photo_id).first()
    url = media_asset_url(photo, absolute=absolute)
    if url:
        return url
    return (getattr(user, "photo_url", None) or "").strip()


def _resolve_media_for_store(*, store: Store, media_id: str) -> MediaAsset:
    try:
        media_uuid = UUID(str(media_id).strip())
    except (TypeError, ValueError) as exc:
        raise ClientError("VALIDATION_ERROR", "Invalid media id", 422) from exc
    asset = MediaAsset.objects.filter(pk=media_uuid, store_id=store.id).first()
    if asset is None:
        raise ClientError("MEDIA_NOT_FOUND", "Media not found", 404)
    return asset


def attach_user_photo(*, user: User, media_id: str | None) -> MediaAsset | None:
    """Bind (or clear) a MediaAsset as the user's profile photo — uploader-owned only."""
    if media_id is None or str(media_id).strip() == "":
        user.photo = None
        user.photo_url = ""
        user.save(update_fields=["photo", "photo_url"])
        return None
    try:
        media_uuid = UUID(str(media_id).strip())
    except (TypeError, ValueError) as exc:
        raise ClientError("VALIDATION_ERROR", "Invalid photo_media_id", 422) from exc
    # Profile photos: only assets this user uploaded (never another store's library).
    asset = MediaAsset.objects.filter(pk=media_uuid, uploaded_by_id=user.id).first()
    if asset is None:
        raise ClientError("MEDIA_NOT_FOUND", "Media not found", 404)
    user.photo = asset
    user.photo_url = media_asset_url(asset)[:512]
    user.save(update_fields=["photo", "photo_url"])
    return asset


def _assert_safe_upload(upload: UploadedFile) -> None:
    from .models import _MAX_UPLOAD_BYTES, _SAFE_UPLOAD_EXTENSIONS

    size = int(getattr(upload, "size", 0) or 0)
    if size > _MAX_UPLOAD_BYTES:
        raise ClientError("FILE_TOO_LARGE", "File exceeds 8MB limit", 413)
    name = (getattr(upload, "name", "") or "").strip()
    ext = name.rsplit(".", 1)[-1].lower() if "." in name else ""
    if ext not in _SAFE_UPLOAD_EXTENSIONS:
        raise ClientError("INVALID_FILE_TYPE", "Only images and videos are allowed", 422)
    head = _read_upload_head(upload, 32)
    is_image = head.startswith(b"\x89PNG") or head[:2] == b"\xff\xd8" or head[:4] == b"RIFF"
    is_webp = b"WEBP" in head[:16]
    # Allow known image magic; videos may lack a simple header — extension already gated.
    if ext in {"jpg", "jpeg", "png", "webp", "gif"} and not (is_image or is_webp or head[:3] == b"GIF"):
        raise ClientError("INVALID_FILE_TYPE", "File content does not match image type", 422)


def _prepared_product_cover_upload(upload: UploadedFile) -> UploadedFile:
    """Dashboard sends 1200×1200 squares — skip Pillow when already valid."""
    width, height = read_image_dimensions(upload)
    if width and height and width == height and max(width, height) <= _MAX_COVER_EDGE:
        return upload
    return _square_crop_upload(upload)


@transaction.atomic
def create_media_from_upload(
    *,
    upload: UploadedFile,
    store: Store | None = None,
    title: str = "",
    uploaded_by: User | None = None,
    require_square: bool = False,
) -> MediaAsset:
    """Store upload as MediaAsset; sha256 dedupe is per-store only."""
    import mimetypes

    from .models import detect_media_kind

    _assert_safe_upload(upload)
    if require_square:
        upload = _prepared_product_cover_upload(upload)
    digest = _sha256_upload(upload)
    width, height = read_image_dimensions(upload)
    if digest and store is not None:
        duplicate = MediaAsset.objects.filter(store_id=store.id, sha256=digest).first()
        if duplicate is not None:
            cleaned_title = (title or "").strip()
            if cleaned_title and duplicate.title != cleaned_title[:128]:
                duplicate.title = cleaned_title[:128]
                duplicate.save(update_fields=["title", "updated_at"])
            _maybe_build_derivatives(duplicate)
            return duplicate

    upload_name = (getattr(upload, "name", "") or "").strip()
    guessed, _ = mimetypes.guess_type(upload_name)
    mime = guessed or ""
    size = int(getattr(upload, "size", 0) or 0)

    asset = MediaAsset(
        store=store,
        title=(title or upload_name or "")[:128],
        uploaded_by=uploaded_by,
        width=width,
        height=height,
        sha256=digest,
        size_bytes=size,
        mime_type=mime,
        kind=detect_media_kind(upload_name, mime),
        is_validated=size > 0,
    )
    asset.file = upload
    try:
        asset.save(skip_metadata=True)
    except IntegrityError:
        # Race on unique (store, sha256) — return the winner in this store only.
        if digest and store is not None:
            duplicate = MediaAsset.objects.filter(store_id=store.id, sha256=digest).first()
            if duplicate is not None:
                _maybe_build_derivatives(duplicate)
                return duplicate
        raise
    _maybe_build_derivatives(asset)
    return asset


def _build_derivatives_inline(asset_id: str) -> None:
    from .media_derivatives import ensure_media_derivatives

    asset = MediaAsset.objects.filter(pk=asset_id).first()
    if asset is None:
        return
    try:
        ensure_media_derivatives(asset)
    except Exception:  # noqa: BLE001
        logger.warning("build_media_derivatives_inline_failed asset_id=%s", asset_id, exc_info=True)


def _enqueue_derivatives(asset_id: str) -> None:
    try:
        from .tasks import build_media_derivatives_task

        build_media_derivatives_task.delay(asset_id)
    except Exception:  # noqa: BLE001
        # Broker down — build inline so covers still get variants (master is served meanwhile).
        logger.warning("enqueue_media_derivatives_failed asset_id=%s", asset_id, exc_info=True)
        _build_derivatives_inline(asset_id)


def _maybe_build_derivatives(asset: MediaAsset) -> None:
    """Schedule WebP variants after the upload transaction commits (never blocks the request)."""
    from .media_derivatives import COVER_VARIANT_WIDTHS
    from .models import MediaKind

    if asset.kind != MediaKind.IMAGE or not asset.file:
        return
    keys = asset.derivative_keys if isinstance(asset.derivative_keys, dict) else {}
    if all(keys.get(str(width)) for width in COVER_VARIANT_WIDTHS):
        return
    asset_id = str(asset.pk)
    transaction.on_commit(lambda: _enqueue_derivatives(asset_id))


@transaction.atomic
def create_media_from_external_url(
    *,
    external_url: str,
    store: Store | None = None,
    title: str = "",
    uploaded_by: User | None = None,
) -> MediaAsset:
    url = (external_url or "").strip()
    if not url:
        raise ValueError("external_url is required")
    asset = MediaAsset(
        store=store,
        title=(title or url)[:128],
        external_url=url[:512],
        uploaded_by=uploaded_by,
    )
    asset.save()
    return asset


def attach_product_cover(
    product: Product,
    *,
    upload: UploadedFile | None = None,
    media_id: str | None = None,
    external_url: str | None = None,
    uploaded_by: User | None = None,
) -> Product:
    """Optional upload path for catalog create/update — media must belong to product.store."""
    store = product.store
    asset: MediaAsset | None = None
    if upload is not None:
        asset = create_media_from_upload(
            upload=upload,
            store=store,
            uploaded_by=uploaded_by,
            require_square=True,
        )
    elif media_id:
        asset = _resolve_media_for_store(store=store, media_id=str(media_id))
    elif external_url:
        asset = create_media_from_external_url(
            external_url=external_url,
            store=store,
            uploaded_by=uploaded_by,
        )
    if asset is not None:
        product.cover = asset
        product.save(update_fields=["cover", "updated_at"])
    return product
