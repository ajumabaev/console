"""MediaAsset create/dedupe and product cover URL helpers — store-scoped."""

from __future__ import annotations

import hashlib
from typing import Any
from uuid import UUID

from django.conf import settings
from django.core.files.uploadedfile import UploadedFile
from django.db import IntegrityError, transaction

from .exceptions import ClientError
from .models import MediaAsset, Product, Store, User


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
    if absolute and url.startswith("/"):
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


@transaction.atomic
def create_media_from_upload(
    *,
    upload: UploadedFile,
    store: Store | None = None,
    title: str = "",
    uploaded_by: User | None = None,
) -> MediaAsset:
    """Store upload as MediaAsset; sha256 dedupe is per-store only."""
    digest = _sha256_upload(upload)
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
