"""Serve MEDIA_ROOT with cache-friendly Cache-Control + ETag (NikoVella pattern)."""

from __future__ import annotations

import mimetypes
from pathlib import Path

from django.conf import settings
from django.http import FileResponse, Http404, HttpResponseNotModified
from django.utils.http import http_date
from django.views.static import was_modified_since


def media_serve(request, path: str):
    """Public product/media assets — long cache + SWR for edge/CDN."""
    document_root = Path(settings.MEDIA_ROOT).resolve()
    fullpath = (document_root / path).resolve()
    if not str(fullpath).startswith(str(document_root)) or not fullpath.is_file():
        raise Http404("Media not found")

    statobj = fullpath.stat()
    if not was_modified_since(request.META.get("HTTP_IF_MODIFIED_SINCE"), statobj.st_mtime):
        return HttpResponseNotModified()

    etag = f'W/"{statobj.st_mtime_ns:x}-{statobj.st_size:x}"'
    if_none_match = (request.META.get("HTTP_IF_NONE_MATCH") or "").strip()
    if if_none_match and if_none_match == etag:
        return HttpResponseNotModified()

    content_type, encoding = mimetypes.guess_type(str(fullpath))
    content_type = content_type or "application/octet-stream"
    response = FileResponse(fullpath.open("rb"), content_type=content_type)
    if encoding:
        response.headers["Content-Encoding"] = encoding
    response.headers["Last-Modified"] = http_date(statobj.st_mtime)
    response.headers["ETag"] = etag
    response.headers["Cache-Control"] = "public, max-age=86400, stale-while-revalidate=604800"
    response.headers["CDN-Cache-Control"] = "public, max-age=86400, stale-while-revalidate=604800"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response
