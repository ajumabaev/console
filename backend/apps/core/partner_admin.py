"""Partner accounts, driven only by StarPay admin over admin_net."""

from __future__ import annotations

import hmac

from django.conf import settings
from django.db import IntegrityError, transaction
from ninja import Router, Schema

from .exceptions import ClientError
from .models import User
from .phones import normalize_uz_phone
from .services import invalidate_user_read_cache

router = Router()


class PartnerCreateIn(Schema):
    phone: str
    password: str
    name: str = ""


class PartnerUpdateIn(Schema):
    phone: str = ""
    password: str = ""
    blocked: bool | None = None
    frozen: bool | None = None
    deleted: bool = False


def _require_starpay(request) -> None:
    expected = getattr(settings, "STARPAY_OPS_TOKEN", "") or ""
    token = request.headers.get("X-Internal-Token", "")
    if not expected or not token or not hmac.compare_digest(token.encode(), expected.encode()):
        raise ClientError("FORBIDDEN", "Forbidden", 403)


def _check_password(password: str) -> str:
    value = password.strip()
    if len(value) < 8:
        raise ClientError("WEAK_PASSWORD", "Password must be at least 8 characters", 400)
    return value


def _free_phone(phone: str, *, pk: int | None = None) -> str:
    value = normalize_uz_phone(phone)
    if not value:
        raise ClientError("INVALID_PHONE", "Enter a complete Uzbekistan number", 400)
    if User.objects.filter(phone=value).exclude(pk=pk).exists():
        raise ClientError("PHONE_TAKEN", "Phone is already in use", 409)
    return value


def _out(user: User) -> dict:
    return {"id": user.pk, "phone": user.phone, "status": user.account_status}


@router.post("")
def create_partner(request, body: PartnerCreateIn):
    _require_starpay(request)
    password = _check_password(body.password)
    phone = _free_phone(body.phone)
    try:
        with transaction.atomic():
            user = User.objects.create_user(
                phone, password, ops_role=User.OpsRole.STARPAY, first_name=body.name.strip()[:150]
            )
    except IntegrityError as exc:
        raise ClientError("PHONE_TAKEN", "Phone is already in use", 409) from exc
    return _out(user)


@router.post("/{user_id}")
def update_partner(request, user_id: int, body: PartnerUpdateIn):
    _require_starpay(request)
    # atomic() as a decorator hides annotations from Ninja (future annotations).
    with transaction.atomic():
        user = User.objects.select_for_update().filter(pk=user_id).first()
        if user is None:
            raise ClientError("NOT_FOUND", "Account not found", 404)
        if not user.is_partner or user.is_superuser:
            raise ClientError("NOT_PARTNER", "Not a partner account", 403)
        revoke = False
        if body.deleted:
            # The row stays for audit; the login is released and can never sign in.
            user.is_active = False
            user.phone = f"del{user.pk}"
            user.set_unusable_password()
            revoke = True
        else:
            if body.phone:
                user.phone = _free_phone(body.phone, pk=user.pk)
                revoke = True
            if body.password:
                user.set_password(_check_password(body.password))
                revoke = True
            if body.blocked is not None:
                user.is_active = not body.blocked
                revoke = revoke or body.blocked
            if body.frozen is not None:
                user.account_frozen = body.frozen
        if revoke:
            user.session_version += 1
        user.save()
        transaction.on_commit(lambda: invalidate_user_read_cache(user.pk))
        return _out(user)
