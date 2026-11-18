"""List pagination helpers."""

from __future__ import annotations

from typing import Any


def normalize_page(page: int | None, page_size: int | None, *, max_size: int = 100) -> tuple[int, int]:
    p = 1 if page is None or page < 1 else int(page)
    size = 20 if page_size is None or page_size < 1 else min(int(page_size), max_size)
    return p, size


def paginate_queryset(qs, *, page: int, page_size: int) -> tuple[list[Any], int, int, int]:
    p, size = normalize_page(page, page_size)
    total = qs.count()
    offset = (p - 1) * size
    items = list(qs[offset : offset + size])
    return items, total, p, size


def list_envelope(items: list[Any], *, total: int, page: int, page_size: int, **extra: Any) -> dict[str, Any]:
    data: dict[str, Any] = {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
    }
    data.update(extra)
    return data
