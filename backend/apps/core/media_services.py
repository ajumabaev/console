"""MediaAsset create/dedupe and product cover URL helpers — store-scoped."""

from __future__ import annotations

import hashlib
import struct
from typing import Any
from uuid import UUID

from django.conf import settings
from django.core.files.uploadedfile import UploadedFile
from django.db import IntegrityError, transaction

from .exceptions import ClientError
from .models import MediaAsset, Product, Store, User

# Product covers stored as 1:1 center crop (market grids + PDP are aspect-square).
_MAX_COVER_EDGE = 2048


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


def serialize_media_asset(asset: MediaAsset) -> dict[str, Any]:
    return {
        "id": str(asset.id),
        "url": media_asset_url(asset),
    }


def _sha256_upload(upload: UploadedFile) -> str:
    digest = hashlib.sha256()
    if hasattr(upload, "seek"):
        upload.seek(0)
    for chunk in upload.chunks():
        digest.update(chunk)
    if hasattr(upload, "seek"):
        upload.seek(0)
    return digest.hexdigest()


def media_asset_url(asset: MediaAsset | None, *, absolute: bool = False) -> str:
    if asset is None:
        return ""
    url = (asset.url or "").strip()
    if not url:
        return ""
    if url.startswith(("http://", "https://")):
        return url
    if absolute and url.startswith("/"):
        cdn = (getattr(settings, "AWS_S3_PUBLIC_CUSTOM_DOMAIN", "") or "").strip()
        if cdn and getattr(settings, "USE_R2_MEDIA", False):
            from config.storage_backends import public_object_in_r2

            key = url.removeprefix("/media/").lstrip("/")
            if public_object_in_r2(key):
                return f"https://{cdn.rstrip('/')}/{key}"
        origin = (getattr(settings, "PUBLIC_ORIGIN", "") or "").rstrip("/")
        return f"{origin}{url}" if origin else url
    return url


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
    _assert_safe_upload(upload)
    if require_square:
        upload = _square_crop_upload(upload)
    digest = _sha256_upload(upload)
    width, height = read_image_dimensions(upload)
    if digest and store is not None:
        duplicate = MediaAsset.objects.filter(store_id=store.id, sha256=digest).first()
        if duplicate is not None:
            cleaned_title = (title or "").strip()
            if cleaned_title and duplicate.title != cleaned_title[:128]:
                duplicate.title = cleaned_title[:128]
                duplicate.save(update_fields=["title", "updated_at"])
            return duplicate

    asset = MediaAsset(
        store=store,
        title=(title or getattr(upload, "name", "") or "")[:128],
        uploaded_by=uploaded_by,
        width=width,
        height=height,
    )
    asset.file = upload
    try:
        asset.save()
    except IntegrityError:
        # Race on unique (store, sha256) — return the winner in this store only.
        if digest and store is not None:
            duplicate = MediaAsset.objects.filter(store_id=store.id, sha256=digest).first()
            if duplicate is not None:
                return duplicate
        raise
    return asset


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
