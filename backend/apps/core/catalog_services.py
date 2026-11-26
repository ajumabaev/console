"""Catalog (categories + products) services."""

from __future__ import annotations

from typing import Any
from uuid import uuid4

from django.db import IntegrityError, transaction
from django.db.models import Count, Q, QuerySet
from django.utils.text import slugify

from .exceptions import ClientError
from .media_services import attach_product_cover, product_cover_url, serialize_media_asset
from .models import Category, Product, Store
from .money import money_str, parse_money
from .pagination import list_envelope, paginate_queryset
from .period import iso_dt


def _raise_category_name_taken() -> None:
    raise ClientError("CATEGORY_NAME_TAKEN", "Category name already exists", 409)


def _unique_product_sku(store_id: int, sku: str | None = None) -> str:
    cleaned = (sku or "").strip()
    if cleaned:
        return cleaned[:64]
    for _ in range(12):
        candidate = f"SKU-{uuid4().hex[:8].upper()}"
        if not Product.objects.filter(store_id=store_id, sku=candidate).exists():
            return candidate
    return f"SKU-{uuid4().hex[:12].upper()}"


def _unique_category_slug(store_id: int, name: str, *, exclude_id: int | None = None) -> str:
    base = slugify(name) or "category"
    base = base[:120]
    candidate = base
    n = 2
    while True:
        qs = Category.objects.filter(store_id=store_id, slug=candidate)
        if exclude_id is not None:
            qs = qs.exclude(pk=exclude_id)
        if not qs.exists():
            return candidate
        suffix = f"-{n}"
        candidate = f"{base[: 140 - len(suffix)]}{suffix}"
        n += 1


def _products_count_map(store_id: int, category_ids: list[int]) -> dict[int, int]:
    if not category_ids:
        return {}
    rows = (
        Product.objects.filter(store_id=store_id, category_id__in=category_ids)
        .exclude(status=Product.Status.ARCHIVED)
        .values("category_id")
        .annotate(c=Count("id"))
    )
    return {int(r["category_id"]): int(r["c"]) for r in rows if r["category_id"] is not None}


def serialize_category_list(cat: Category, *, products_count: int) -> dict[str, Any]:
    return {
        "id": cat.id,
        "name": cat.name,
        "products_count": products_count,
        "is_active": cat.is_active,
        "sort_order": cat.sort_order,
        "parent_id": cat.parent_id,
    }


def serialize_category_detail(cat: Category, *, products_count: int) -> dict[str, Any]:
    data = serialize_category_list(cat, products_count=products_count)
    data.update(
        {
            "slug": cat.slug,
            "description": cat.description or "",
            "created_at": iso_dt(cat.created_at),
            "updated_at": iso_dt(cat.updated_at),
        }
    )
    return data


def serialize_product_list(product: Product) -> dict[str, Any]:
    cover_media = (
        serialize_media_asset(product.cover, absolute=True)
        if product.cover_id and getattr(product, "cover", None)
        else {}
    )
    cover = (cover_media.get("url") or "").strip() or product_cover_url(product)
    row: dict[str, Any] = {
        "id": product.id,
        "name": product.name,
        "sku": product.sku,
        "category_id": product.category_id,
        "category_name": product.category.name if product.category_id and product.category else None,
        "price": money_str(product.price),
        "stock": product.stock,
        "status": product.status,
        "tone": product.tone or None,
        "subtitle": product.subtitle or "",
        "description": product.description or "",
        "is_featured": bool(product.is_featured),
        "cover_url": cover or None,
    }
    variants = cover_media.get("variants")
    if variants:
        row["cover_variants"] = variants
    return row


def serialize_product_detail(product: Product) -> dict[str, Any]:
    data = serialize_product_list(product)
    data.update(
        {
            "created_at": iso_dt(product.created_at),
            "updated_at": iso_dt(product.updated_at),
        }
    )
    return data


def list_categories(
    store: Store,
    *,
    q: str | None = None,
    status: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    qs: QuerySet[Category] = Category.objects.filter(store_id=store.id)
    if q:
        qs = qs.filter(name__icontains=q.strip())
    status_key = (status or "all").strip().lower()
    if status_key == "active":
        qs = qs.filter(is_active=True)
    elif status_key == "inactive":
        qs = qs.filter(is_active=False)
    elif status_key not in {"", "all"}:
        raise ClientError("VALIDATION_ERROR", "Invalid status", 422)

    qs = qs.order_by("sort_order", "name", "id")
    items_raw, total, page, page_size = paginate_queryset(qs, page=page, page_size=page_size)
    counts = _products_count_map(store.id, [c.id for c in items_raw])
    items = [serialize_category_list(c, products_count=counts.get(c.id, 0)) for c in items_raw]
    return list_envelope(items, total=total, page=page, page_size=page_size)


def get_category(store: Store, category_id: int) -> dict[str, Any]:
    cat = Category.objects.filter(store_id=store.id, pk=category_id).first()
    if cat is None:
        raise ClientError("CATEGORY_NOT_FOUND", "Category not found", 404)
    counts = _products_count_map(store.id, [cat.id])
    return serialize_category_detail(cat, products_count=counts.get(cat.id, 0))


def _category_descendant_ids(store_id: int, category_id: int) -> set[int]:
    """All direct/indirect children of category_id within the store."""
    seen: set[int] = set()
    frontier = [category_id]
    while frontier:
        rows = list(
            Category.objects.filter(store_id=store_id, parent_id__in=frontier).values_list("id", flat=True)
        )
        next_ids = [int(r) for r in rows if int(r) not in seen]
        seen.update(next_ids)
        frontier = next_ids
    return seen


def _resolve_parent_category(store: Store, parent_id: int | None) -> Category | None:
    if parent_id is None:
        return None
    parent = Category.objects.filter(store_id=store.id, pk=int(parent_id)).first()
    if parent is None:
        raise ClientError("CATEGORY_NOT_FOUND", "Parent category not found", 404)
    return parent


def _assert_category_parent_valid(
    store_id: int,
    *,
    category_id: int | None,
    parent_id: int | None,
) -> None:
    if parent_id is None:
        return
    pid = int(parent_id)
    if category_id is not None and pid == category_id:
        raise ClientError("VALIDATION_ERROR", "Category cannot be its own parent", 422)
    if category_id is not None and pid in _category_descendant_ids(store_id, category_id):
        raise ClientError("VALIDATION_ERROR", "Parent cannot be a child of this category", 422)


def _assert_category_name_available(
    store_id: int,
    name: str,
    *,
    exclude_id: int | None = None,
) -> None:
    qs = Category.objects.filter(store_id=store_id, name__iexact=name)
    if exclude_id is not None:
        qs = qs.exclude(pk=exclude_id)
    if qs.exists():
        _raise_category_name_taken()


@transaction.atomic
def create_category(
    store: Store,
    *,
    name: str,
    is_active: bool = True,
    sort_order: int | None = None,
    description: str | None = None,
    parent_id: int | None = None,
) -> dict[str, Any]:
    cleaned = (name or "").strip()
    if not cleaned:
        raise ClientError("VALIDATION_ERROR", "Name is required", 422)
    _assert_category_name_available(store.id, cleaned)
    _assert_category_parent_valid(store.id, category_id=None, parent_id=parent_id)
    parent = _resolve_parent_category(store, parent_id)
    desc = (description or "").strip()[:1000]
    try:
        cat = Category.objects.create(
            store=store,
            name=cleaned,
            slug=_unique_category_slug(store.id, cleaned),
            description=desc,
            parent=parent,
            is_active=bool(is_active),
            sort_order=0 if sort_order is None else int(sort_order),
        )
    except IntegrityError as exc:
        if "core_category_store_name_ci_uniq" in str(exc):
            _raise_category_name_taken()
        raise
    return serialize_category_detail(cat, products_count=0)


@transaction.atomic
def update_category(store: Store, category_id: int, data: dict[str, Any]) -> dict[str, Any]:
    cat = Category.objects.select_for_update().filter(store_id=store.id, pk=category_id).first()
    if cat is None:
        raise ClientError("CATEGORY_NOT_FOUND", "Category not found", 404)
    if "name" in data and data["name"] is not None:
        cleaned = str(data["name"]).strip()
        if not cleaned:
            raise ClientError("VALIDATION_ERROR", "Name is required", 422)
        if cleaned.casefold() != (cat.name or "").casefold():
            _assert_category_name_available(store.id, cleaned, exclude_id=cat.id)
            cat.name = cleaned
            cat.slug = _unique_category_slug(store.id, cleaned, exclude_id=cat.id)
        elif cleaned != cat.name:
            cat.name = cleaned
    if "is_active" in data and data["is_active"] is not None:
        cat.is_active = bool(data["is_active"])
    if "sort_order" in data and data["sort_order"] is not None:
        cat.sort_order = int(data["sort_order"])
    if "description" in data and data["description"] is not None:
        cat.description = str(data["description"]).strip()[:1000]
    if "parent_id" in data:
        parent_raw = data["parent_id"]
        parent_id = int(parent_raw) if parent_raw is not None else None
        _assert_category_parent_valid(store.id, category_id=cat.id, parent_id=parent_id)
        cat.parent = _resolve_parent_category(store, parent_id)
    try:
        cat.save()
    except IntegrityError as exc:
        if "core_category_store_name_ci_uniq" in str(exc):
            _raise_category_name_taken()
        raise
    counts = _products_count_map(store.id, [cat.id])
    return serialize_category_detail(cat, products_count=counts.get(cat.id, 0))


@transaction.atomic
def delete_category(store: Store, category_id: int) -> dict[str, bool]:
    cat = Category.objects.select_for_update().filter(store_id=store.id, pk=category_id).first()
    if cat is None:
        raise ClientError("CATEGORY_NOT_FOUND", "Category not found", 404)
    if Product.objects.filter(store_id=store.id, category_id=cat.id).exists():
        raise ClientError("CATEGORY_NOT_EMPTY", "Category has products", 409)
    cat.delete()
    return {"ok": True}


def _product_tabs(store_id: int) -> dict[str, int]:
    qs = Product.objects.filter(store_id=store_id)
    all_count = qs.count()
    in_stock = qs.filter(status=Product.Status.ACTIVE).count()
    out = qs.filter(status=Product.Status.OUT_OF_STOCK).count()
    archived = qs.filter(status=Product.Status.ARCHIVED).count()
    return {
        "all": all_count,
        "in_stock": in_stock,
        "out_of_stock": out,
        "archived": archived,
    }


def _apply_product_status(stock: int, status: str | None) -> str:
    if status == Product.Status.ARCHIVED:
        return Product.Status.ARCHIVED
    if status == Product.Status.OUT_OF_STOCK or stock <= 0:
        return Product.Status.OUT_OF_STOCK
    if status == Product.Status.ACTIVE or status is None:
        return Product.Status.ACTIVE
    if status not in {Product.Status.ACTIVE, Product.Status.OUT_OF_STOCK, Product.Status.ARCHIVED}:
        raise ClientError("VALIDATION_ERROR", "Invalid status", 422)
    return status


def list_products(
    store: Store,
    *,
    q: str | None = None,
    tab: str | None = None,
    category_id: int | None = None,
    sort: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    qs = Product.objects.filter(store_id=store.id).select_related("category", "cover")
    if q:
        term = q.strip()
        qs = qs.filter(Q(name__icontains=term) | Q(sku__icontains=term) | Q(category__name__icontains=term))
    if category_id is not None:
        qs = qs.filter(category_id=category_id)

    tab_key = (tab or "all").strip().lower()
    if tab_key == "in_stock":
        qs = qs.filter(status=Product.Status.ACTIVE)
    elif tab_key == "out_of_stock":
        qs = qs.filter(status=Product.Status.OUT_OF_STOCK)
    elif tab_key == "archived":
        qs = qs.filter(status=Product.Status.ARCHIVED)
    elif tab_key not in {"", "all"}:
        raise ClientError("VALIDATION_ERROR", "Invalid tab", 422)

    sort_key = (sort or "newest").strip().lower()
    ordering = {
        "newest": ("-created_at", "-id"),
        "oldest": ("created_at", "id"),
        "price_asc": ("price", "id"),
        "price_desc": ("-price", "id"),
        "name": ("name", "id"),
    }.get(sort_key)
    if ordering is None:
        raise ClientError("VALIDATION_ERROR", "Invalid sort", 422)
    qs = qs.order_by(*ordering)

    tabs = _product_tabs(store.id)
    items_raw, total, page, page_size = paginate_queryset(qs, page=page, page_size=page_size)
    items = [serialize_product_list(p) for p in items_raw]
    return list_envelope(items, total=total, page=page, page_size=page_size, tabs=tabs)


def get_product(store: Store, product_id: int) -> dict[str, Any]:
    product = (
        Product.objects.filter(store_id=store.id, pk=product_id)
        .select_related("category", "cover")
        .first()
    )
    if product is None:
        raise ClientError("PRODUCT_NOT_FOUND", "Product not found", 404)
    return serialize_product_detail(product)


def _resolve_category(store: Store, category_id: int | None) -> Category | None:
    if category_id is None:
        return None
    cat = Category.objects.filter(store_id=store.id, pk=category_id).first()
    if cat is None:
        raise ClientError("CATEGORY_NOT_FOUND", "Category not found", 404)
    return cat


@transaction.atomic
def create_product(store: Store, data: dict[str, Any]) -> dict[str, Any]:
    name = str(data.get("name") or "").strip()
    sku = _unique_product_sku(store.id, str(data.get("sku") or ""))
    if not name:
        raise ClientError("VALIDATION_ERROR", "Name is required", 422)
    if Product.objects.filter(store_id=store.id, sku=sku).exists():
        raise ClientError("SKU_TAKEN", "SKU already exists", 409)

    price = parse_money(data.get("price"), field="price")
    stock = int(data.get("stock") or 0)
    if stock < 0:
        raise ClientError("VALIDATION_ERROR", "stock must be >= 0", 422)
    category = _resolve_category(store, data.get("category_id"))
    status = _apply_product_status(stock, data.get("status"))
    tone = (data.get("tone") or "") or ""
    if tone is None:
        tone = ""
    subtitle = str(data.get("subtitle") or "").strip()[:255]
    description = str(data.get("description") or "").strip()
    is_featured = bool(data.get("is_featured")) if data.get("is_featured") is not None else False

    has_cover_input = bool(
        data.get("cover_upload") is not None or data.get("cover_media_id") or data.get("cover_url")
    )
    if not has_cover_input:
        raise ClientError("VALIDATION_ERROR", "At least one product photo is required", 422)

    product = Product.objects.create(
        store=store,
        category=category,
        name=name,
        sku=sku,
        price=price,
        stock=stock,
        status=status,
        tone=str(tone)[:16],
        subtitle=subtitle,
        description=description,
        is_featured=is_featured,
    )
    attach_product_cover(
        product,
        upload=data.get("cover_upload"),
        media_id=str(data["cover_media_id"]) if data.get("cover_media_id") else None,
        external_url=str(data["cover_url"]) if data.get("cover_url") else None,
    )
    product = Product.objects.select_related("category", "cover").get(pk=product.pk)
    if not product.cover_id:
        raise ClientError("VALIDATION_ERROR", "At least one product photo is required", 422)
    return serialize_product_detail(product)


@transaction.atomic
def update_product(store: Store, product_id: int, data: dict[str, Any]) -> dict[str, Any]:
    # Lock row only — PG rejects FOR UPDATE with nullable OUTER JOIN from select_related.
    product = (
        Product.objects.select_for_update()
        .filter(store_id=store.id, pk=product_id)
        .first()
    )
    if product is None:
        raise ClientError("PRODUCT_NOT_FOUND", "Product not found", 404)

    if "name" in data and data["name"] is not None:
        name = str(data["name"]).strip()
        if not name:
            raise ClientError("VALIDATION_ERROR", "Name is required", 422)
        product.name = name
    if "sku" in data and data["sku"] is not None:
        sku = str(data["sku"]).strip()
        if not sku:
            raise ClientError("VALIDATION_ERROR", "SKU is required", 422)
        if Product.objects.filter(store_id=store.id, sku=sku).exclude(pk=product.id).exists():
            raise ClientError("SKU_TAKEN", "SKU already exists", 409)
        product.sku = sku
    if "category_id" in data:
        product.category = _resolve_category(store, data["category_id"])
    if "price" in data:
        product.price = parse_money(data["price"], field="price")
    if "stock" in data and data["stock"] is not None:
        stock = int(data["stock"])
        if stock < 0:
            raise ClientError("VALIDATION_ERROR", "stock must be >= 0", 422)
        product.stock = stock
    if "tone" in data:
        product.tone = (str(data["tone"]) if data["tone"] is not None else "")[:16]
    if "subtitle" in data and data["subtitle"] is not None:
        product.subtitle = str(data["subtitle"]).strip()[:255]
    if "description" in data and data["description"] is not None:
        product.description = str(data["description"]).strip()
    if "is_featured" in data and data["is_featured"] is not None:
        product.is_featured = bool(data["is_featured"])

    status_in = data["status"] if "status" in data else None
    if status_in is not None or "stock" in data:
        product.status = _apply_product_status(product.stock, status_in if status_in is not None else product.status)

    product.save()
    if data.get("cover_upload") is not None or data.get("cover_media_id") or data.get("cover_url"):
        attach_product_cover(
            product,
            upload=data.get("cover_upload"),
            media_id=str(data["cover_media_id"]) if data.get("cover_media_id") else None,
            external_url=str(data["cover_url"]) if data.get("cover_url") else None,
        )
    product = Product.objects.select_related("category", "cover").get(pk=product.pk)
    if not product.cover_id:
        raise ClientError("VALIDATION_ERROR", "At least one product photo is required", 422)
    return serialize_product_detail(product)


@transaction.atomic
def delete_product(store: Store, product_id: int) -> dict[str, bool]:
    product = Product.objects.select_for_update().filter(store_id=store.id, pk=product_id).first()
    if product is None:
        raise ClientError("PRODUCT_NOT_FOUND", "Product not found", 404)
    product.delete()
    return {"ok": True}
