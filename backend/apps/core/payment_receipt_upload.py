"""Payment transfer receipt uploads (images + PDF only)."""

from __future__ import annotations

from .exceptions import ClientError

ALLOWED_RECEIPT_MIMES = frozenset(
    {
        "image/jpeg",
        "image/png",
        "image/webp",
        "application/pdf",
    }
)

BLOCKED_EXTENSIONS = frozenset(
    {
        ".apk",
        ".exe",
        ".bat",
        ".cmd",
        ".com",
        ".msi",
        ".scr",
        ".js",
        ".mjs",
        ".html",
        ".htm",
        ".svg",
        ".zip",
        ".rar",
        ".7z",
        ".tar",
        ".gz",
        ".php",
        ".sh",
        ".jar",
        ".dmg",
        ".deb",
        ".rpm",
    }
)

MIME_TO_EXT = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
}

ALLOWED_RECEIPT_EXTENSIONS = frozenset(
    {
        ".jpg",
        ".jpeg",
        ".png",
        ".webp",
        ".pdf",
    }
)

MAX_RECEIPT_BYTES = 6 * 1024 * 1024
MIN_RECEIPT_BYTES = 64


def _filename_ext(name: str) -> str:
    from pathlib import Path

    return Path((name or "").strip()).suffix.lower()


def sniff_receipt_mime(raw: bytes) -> str | None:
    if len(raw) < 12:
        return None
    if raw[:4] == b"%PDF":
        return "application/pdf"
    if raw[0:2] == b"\xff\xd8":
        return "image/jpeg"
    if raw[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if (
        raw[:4] == b"RIFF"
        and len(raw) >= 12
        and raw[8:12] == b"WEBP"
    ):
        return "image/webp"
    return None


def read_and_validate_receipt_upload(upload) -> tuple[bytes, str, str]:
    """Return (raw bytes, content_type, file extension including dot)."""
    declared = str(getattr(upload, "content_type", "") or "").split(";")[0].strip().lower()
    name = str(getattr(upload, "name", "") or "")
    ext_from_name = _filename_ext(name)
    if ext_from_name in BLOCKED_EXTENSIONS:
        raise ClientError(
            "VALIDATION_ERROR",
            "This file type is not allowed",
            422,
        )

    raw = upload.read() if hasattr(upload, "read") else b""
    if hasattr(upload, "seek"):
        upload.seek(0)
    size = len(raw)
    if size > MAX_RECEIPT_BYTES:
        raise ClientError("VALIDATION_ERROR", "File is too large", 422)
    if size < MIN_RECEIPT_BYTES:
        raise ClientError("VALIDATION_ERROR", "File is too small", 422)

    sniffed = sniff_receipt_mime(raw)
    if sniffed is None:
        raise ClientError(
            "VALIDATION_ERROR",
            "Receipt must be a JPEG, PNG, WebP image, or PDF",
            422,
        )

    if declared and declared not in ALLOWED_RECEIPT_MIMES:
        raise ClientError(
            "VALIDATION_ERROR",
            "Receipt must be a JPEG, PNG, WebP image, or PDF",
            422,
        )
    if declared and declared != sniffed and not (
        declared == "image/jpg" and sniffed == "image/jpeg"
    ):
        raise ClientError("VALIDATION_ERROR", "File content does not match type", 422)

    content_type = sniffed
    ext = MIME_TO_EXT.get(content_type, ".bin")
    if ext_from_name in MIME_TO_EXT.values() and ext_from_name != ext:
        raise ClientError("VALIDATION_ERROR", "File extension does not match content", 422)

    return raw, content_type, ext


PREVIEWABLE_RECEIPT_MIMES = frozenset(
    {
        "image/jpeg",
        "image/png",
        "image/webp",
    }
)


def receipt_download_filename(content_type: str, receipt_path: str = "") -> str:
    import mimetypes
    from pathlib import Path

    path = (receipt_path or "").strip()
    suffix = Path(path).suffix.lower() if path else ""
    if suffix and len(suffix) <= 8:
        return f"receipt{suffix}"
    ct = (content_type or "").strip() or "application/octet-stream"
    ext = mimetypes.guess_extension(ct, strict=False) or ".bin"
    if ext == ".jpe":
        ext = ".jpg"
    return f"receipt{ext}"


def receipt_may_be_served(
    path: str,
    content_type: str | None,
    raw: bytes,
    *,
    file_size: int | None = None,
) -> bool:
    """Strict gate for downloads and has_receipt (blocks legacy disallowed uploads)."""
    p = (path or "").strip()
    if not p or len(raw) < MIN_RECEIPT_BYTES:
        return False
    size = file_size if file_size is not None else len(raw)
    if size > MAX_RECEIPT_BYTES or size < MIN_RECEIPT_BYTES:
        return False

    suffix = _filename_ext(p)
    if suffix in BLOCKED_EXTENSIONS:
        return False
    if suffix and suffix not in ALLOWED_RECEIPT_EXTENSIONS:
        return False

    sniffed = sniff_receipt_mime(raw)
    if sniffed in ALLOWED_RECEIPT_MIMES:
        return True

    head = raw[:512]
    lower_head = head.lstrip().lower()
    if lower_head.startswith(b"<?xml") or lower_head.startswith(b"<svg"):
        return False
    if lower_head.startswith(b"<!doctype html") or lower_head.startswith(b"<html"):
        return False
    if head[:2] == b"MZ" or head[:4] == b"PK\x03\x04":
        return False

    return False


def receipt_is_previewable(
    content_type: str | None,
    path: str = "",
    *,
    sniffed: str | None = None,
) -> bool:
    from config.storage_backends import guess_content_type

    if sniffed == "application/pdf":
        return False
    if sniffed in PREVIEWABLE_RECEIPT_MIMES:
        return True

    p = (path or "").strip()
    suffix = _filename_ext(p)
    if suffix in BLOCKED_EXTENSIONS:
        return False
    if suffix == ".pdf":
        return False
    if suffix and suffix not in ALLOWED_RECEIPT_EXTENSIONS:
        return False
    ct = (content_type or "").strip() or guess_content_type(path)
    if ct in ("application/pdf", "image/svg+xml"):
        return False
    return ct in PREVIEWABLE_RECEIPT_MIMES


def read_receipt_access_probe(receipt_path: str) -> tuple[bytes, int] | None:
    """Read receipt head + size for access checks; None if missing/unreadable."""
    import os

    from .storage_access import get_private_storage

    path = (receipt_path or "").strip()
    if not path:
        return None
    storage = get_private_storage()
    try:
        if not storage.exists(path):
            return None
        with storage.open(path, "rb") as handle:
            head = handle.read(8192)
            if not head:
                return None
            try:
                handle.seek(0, os.SEEK_END)
                size = int(handle.tell())
            except (OSError, TypeError, ValueError):
                try:
                    size = int(storage.size(path))
                except Exception:
                    size = len(head)
        return head, size
    except Exception:
        return None