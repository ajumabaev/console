"""Phase2 catalog API."""

from __future__ import annotations

from django.http import JsonResponse
from ninja import File, Router, Schema
from ninja.files import UploadedFile

from . import catalog_services
from .api_helpers import require_store_user
from .exceptions import ClientError
from .media_services import create_media_from_upload, serialize_media_asset

router = Router(tags=["catalog"])


def _created(data: dict) -> JsonResponse:
    response = JsonResponse(data, status=201)
    response["Cache-Control"] = "no-store"
    return response


class CategoryCreateIn(Schema):
    name: str
    is_active: bool = True
    sort_order: int | None = None
    description: str | None = None
    parent_id: int | None = None


class CategoryPatchIn(Schema):
    name: str | None = None
    is_active: bool | None = None
    sort_order: int | None = None
    description: str | None = None
    parent_id: int | None = None


class ProductCreateIn(Schema):
    name: str
    sku: str = ""
    category_id: int | None = None
    price: str
    stock: int = 0
    status: str | None = None
    tone: str | None = None
    subtitle: str | None = None
    description: str | None = None
    is_featured: bool | None = None
    cover_media_id: str | None = None


class ProductPatchIn(Schema):
    name: str | None = None
    sku: str | None = None
    category_id: int | None = None
    price: str | None = None
    stock: int | None = None
    status: str | None = None
    tone: str | None = None
    subtitle: str | None = None
    description: str | None = None
    is_featured: bool | None = None
    cover_media_id: str | None = None


@router.get("/categories")
def categories_list(
    request,
    q: str | None = None,
    status: str | None = None,
    page: int = 1,
    page_size: int = 20,
):
    _user, store, _membership = require_store_user(request)
    return catalog_services.list_categories(store, q=q, status=status, page=page, page_size=page_size)


@router.post("/categories")
def categories_create(request, body: CategoryCreateIn):
    _user, store, _membership = require_store_user(request)
    return _created(
        catalog_services.create_category(
            store,
            name=body.name,
            is_active=body.is_active,
            sort_order=body.sort_order,
            description=body.description,
            parent_id=body.parent_id,
        )
    )


@router.get("/categories/{category_id}")
def categories_detail(request, category_id: int):
    _user, store, _membership = require_store_user(request)
    return catalog_services.get_category(store, category_id)


@router.patch("/categories/{category_id}")
def categories_patch(request, category_id: int, body: CategoryPatchIn):
    _user, store, _membership = require_store_user(request)
    data = body.model_dump(exclude_unset=True)
    return catalog_services.update_category(store, category_id, data)


@router.delete("/categories/{category_id}")
def categories_delete(request, category_id: int):
    _user, store, _membership = require_store_user(request)
    return catalog_services.delete_category(store, category_id)


@router.get("/products")
def products_list(
    request,
    q: str | None = None,
    tab: str | None = None,
    category_id: int | None = None,
    sort: str | None = None,
    page: int = 1,
    page_size: int = 20,
):
    _user, store, _membership = require_store_user(request)
    return catalog_services.list_products(
        store,
        q=q,
        tab=tab,
        category_id=category_id,
        sort=sort,
        page=page,
        page_size=page_size,
    )


@router.post("/media")
def media_create(request, file: UploadedFile = File(...), scope: str | None = None):
    user, store, _membership = require_store_user(request)
    if file is None:
        raise ClientError("VALIDATION_ERROR", "file is required", 422)
    require_square = (scope or "").strip().lower() == "product_cover"
    asset = create_media_from_upload(
        upload=file,
        store=store,
        uploaded_by=user,
        require_square=require_square,
    )
    return _created(serialize_media_asset(asset))


@router.post("/products")
def products_create(request, body: ProductCreateIn):
    _user, store, _membership = require_store_user(request)
    return _created(catalog_services.create_product(store, body.model_dump()))


@router.get("/products/{product_id}")
def products_detail(request, product_id: int):
    _user, store, _membership = require_store_user(request)
    return catalog_services.get_product(store, product_id)


@router.patch("/products/{product_id}")
def products_patch(request, product_id: int, body: ProductPatchIn):
    _user, store, _membership = require_store_user(request)
    return catalog_services.update_product(store, product_id, body.model_dump(exclude_unset=True))


@router.delete("/products/{product_id}")
def products_delete(request, product_id: int):
    _user, store, _membership = require_store_user(request)
    return catalog_services.delete_product(store, product_id)
