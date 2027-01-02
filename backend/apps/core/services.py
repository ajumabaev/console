"""Auth + tenancy services for Phase 1 / Phase1b."""

from __future__ import annotations

import json
import logging
import time
from datetime import datetime, timezone
from typing import Any, Literal

from django.contrib.auth import authenticate
from django.db import transaction
from django.utils.text import slugify

from .access import require_store_access, resolve_active_store
from .exceptions import ClientError
from .jwt_auth import (
    SESSION_TTL_DAYS,
    create_access_token,
    create_refresh_token,
    decode_token,
    is_refresh_revoked,
    revoke_refresh_token,
)
from .billing_services import serialize_plan
from .models import AppConfig, Store, StoreMembership, User
from .notification_services import (
    ensure_prefs,
    mark_nav_seen,
    nav_badges,
    patch_prefs,
    serialize_prefs,
)
from .permissions import (
    DASHBOARD_ROLES,
    build_permissions,
    can_access_dashboard,
    session_role,
)
from .phones import normalize_uz_phone
from .redis_client import get_redis

_SLUG_FALLBACK = "store"
PUBLIC_CONFIG_TTL = 60
ME_SHELL_CACHE_TTL = 15
STORES_LIST_CACHE_TTL = 15

logger = logging.getLogger(__name__)

MeView = Literal["shell", "settings"]


def get_or_create_app_config() -> AppConfig:
    cfg, _ = AppConfig.objects.get_or_create(
        singleton_key="default",
        defaults={"platform_name": "Console"},
    )
    return cfg


def _public_config_cache_key(version: int) -> str:
    return f"storebox:public_config:v{version}"


def _me_shell_cache_key(user_id: int) -> str:
    return f"storebox:me_shell:u:{user_id}"


def _stores_list_cache_key(user_id: int) -> str:
    return f"storebox:stores_list:u:{user_id}"


def invalidate_user_read_cache(user_id: int) -> None:
    try:
        client = get_redis()
        client.delete(_me_shell_cache_key(user_id), _stores_list_cache_key(user_id))
    except Exception:
        logger.warning("user_read_cache_invalidate_failed user_id=%s", user_id, exc_info=True)


def public_config() -> dict[str, Any]:
    cfg = get_or_create_app_config()
    key = _public_config_cache_key(cfg.config_version)
    try:
        raw = get_redis().get(key)
        if raw:
            return json.loads(raw)
    except Exception:
        logger.warning("public_config_cache_get_failed", exc_info=True)

    data = {
        "platform_name": cfg.platform_name,
        "maintenance_mode": cfg.maintenance_mode,
        "config_version": cfg.config_version,
    }
    try:
        get_redis().setex(key, PUBLIC_CONFIG_TTL, json.dumps(data, separators=(",", ":")))
    except Exception:
        logger.warning("public_config_cache_set_failed", exc_info=True)
    return data


def _unique_slug(base: str) -> str:
    cleaned = slugify(base) or _SLUG_FALLBACK
    cleaned = cleaned[:120]
    candidate = cleaned
    n = 2
    while Store.objects.filter(slug=candidate).exists():
        suffix = f"-{n}"
        candidate = f"{cleaned[: 140 - len(suffix)]}{suffix}"
        n += 1
    return candidate


def _normalize_locale(locale: str | None) -> str:
    value = (locale or "en").strip().lower()
    if value not in {"en", "ru", "uz"}:
        return "en"
    return value


def account_status_for(user: User) -> str:
    return user.account_status


def serialize_store_brief(store: Store, *, role: str) -> dict[str, Any]:
    return {
        "id": store.id,
        "name": store.name,
        "slug": store.slug,
        "status": store.status,
        "role": role,
    }


def serialize_current_store(
    store: Store,
    *,
    role: str,
    include_currency: bool = False,
    include_description: bool = False,
) -> dict[str, Any]:
    data = serialize_store_brief(store, role=role)
    if include_currency:
        data["currency"] = store.currency
    if include_description:
        data["description"] = store.description or ""
    return data


def serialize_user_auth(
    user: User,
    *,
    membership: StoreMembership | None,
    permissions: list[str] | None = None,
) -> dict[str, Any]:
    return {
        "id": user.id,
        "phone": user.phone,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "locale": user.locale,
        "is_platform_admin": user.is_platform_admin,
        "ops_role": user.ops_role or "",
        "account_status": account_status_for(user),
        "permissions": permissions if permissions is not None else build_permissions(user=user, membership=membership),
    }


def build_session_payload(
    *,
    user: User,
    membership: StoreMembership | None,
    store: Store | None,
    platform_maintenance: bool | None = None,
) -> dict[str, Any]:
    now = int(time.time())
    role = session_role(user=user, membership=membership)
    if role is None:
        raise ClientError("DASHBOARD_FORBIDDEN", "Dashboard access is not allowed for this account", 403)
    if platform_maintenance is None:
        platform_maintenance = get_or_create_app_config().maintenance_mode
    shop_status = store.status if store is not None else "active"
    return {
        "v": 1,
        "uid": str(user.id),
        "phone": user.phone,
        "role": role,
        "account_status": account_status_for(user),
        "shop_status": shop_status,
        "platform_maintenance": bool(platform_maintenance),
        "store_id": store.id if store is not None else None,
        "iat": now,
        "exp": now + SESSION_TTL_DAYS * 24 * 60 * 60,
    }


def resolve_current_membership(
    user: User,
    *,
    preferred_store_id: int | None = None,
) -> tuple[StoreMembership | None, Store | None]:
    """Pick active owner/manager membership for dashboard context."""
    store, membership = resolve_active_store(user, preferred_store_id=preferred_store_id)
    return membership, store


def issue_tokens(*, user: User, store_id: int | None) -> tuple[str, str]:
    access = create_access_token(user_id=user.id, store_id=store_id, session_version=user.session_version)
    refresh = create_refresh_token(user_id=user.id, store_id=store_id, session_version=user.session_version)
    return access, refresh


def register_user(
    *,
    first_name: str,
    last_name: str,
    phone: str,
    password: str,
    store_name: str | None = None,
    locale: str | None = None,
    password_hash: str | None = None,
    phone_verified: bool = False,
) -> tuple[User, Store, StoreMembership, str, str, dict[str, Any], dict[str, Any]]:
    """Create owner account. Prefer OTP flow: pass ``password_hash`` after verify."""
    if not password_hash and len(password) < 6:
        raise ClientError("WEAK_PASSWORD", "Password must be at least 6 characters", 400)
    if password_hash is not None and not password_hash:
        raise ClientError("WEAK_PASSWORD", "Password must be at least 6 characters", 400)

    phone_e164 = normalize_uz_phone(phone)
    first = (first_name or "").strip()
    if not first:
        raise ClientError("INVALID_NAME", "First name is required", 400)
    last = (last_name or "").strip()
    name = (store_name or "").strip() or first
    loc = _normalize_locale(locale)

    if User.objects.filter(phone=phone_e164).exists():
        raise ClientError("PHONE_TAKEN", "An account with this phone already exists", 409)

    with transaction.atomic():
        user = User(
            phone=phone_e164,
            first_name=first,
            last_name=last,
            locale=loc,
            is_platform_admin=False,
            is_staff=False,
            is_superuser=False,
            is_active=True,
            phone_verified=phone_verified,
        )
        if password_hash:
            user.password = password_hash
        else:
            user.set_password(password)
        user.save()

        store = Store.objects.create(
            name=name,
            slug=_unique_slug(name),
            status=Store.Status.ACTIVE,
            currency="UZS",
        )
        membership = StoreMembership.objects.create(
            user=user,
            store=store,
            role=StoreMembership.Role.OWNER,
            is_active=True,
        )
        user.current_store = store
        user.save(update_fields=["current_store"])

    permissions = build_permissions(user=user, membership=membership)
    session = build_session_payload(user=user, membership=membership, store=store)
    access, refresh = issue_tokens(user=user, store_id=store.id)
    auth_user = serialize_user_auth(user, membership=membership, permissions=permissions)
    store_out = serialize_store_brief(store, role=membership.role)
    return user, store, membership, access, refresh, {
        "user": auth_user,
        "store": store_out,
        "session": session,
    }, session


def login_user(*, phone: str, password: str) -> tuple[User, Store | None, StoreMembership | None, str, str, dict[str, Any], dict[str, Any]]:
    raw = (phone or "").strip()
    try:
        phone_key = normalize_uz_phone(raw)
    except ClientError:
        phone_key = ""
    user = authenticate(username=phone_key or raw, password=password) if (phone_key or raw) else None
    if user is None and raw and not phone_key:
        # Partners sign in with the username StarPay admin assigned, not a phone.
        partner = User.objects.filter(username__iexact=raw, ops_role=User.OpsRole.STARPAY).first()
        if partner is not None and partner.check_password(password):
            user = partner
    if user is None:
        existing = User.objects.filter(phone=phone_key or raw).first()
        if existing is not None and not existing.is_active:
            raise ClientError("USER_BLOCKED", "User is blocked", 403)
        raise ClientError("INVALID_CREDENTIALS", "Invalid phone or password", 401)

    if not user.is_active:
        raise ClientError("USER_BLOCKED", "User is blocked", 403)

    membership, store = resolve_current_membership(user)
    if not can_access_dashboard(user=user, membership=membership):
        raise ClientError("DASHBOARD_FORBIDDEN", "Dashboard access is not allowed for this account", 403)

    if store is not None and user.current_store_id != store.id:
        user.current_store = store
        user.save(update_fields=["current_store"])

    user.last_login = datetime.now(timezone.utc)
    user.save(update_fields=["last_login"])

    permissions = build_permissions(user=user, membership=membership)
    session = build_session_payload(user=user, membership=membership, store=store)
    access, refresh = issue_tokens(user=user, store_id=store.id if store else None)

    store_out = None
    if store is not None and membership is not None:
        store_out = serialize_store_brief(store, role=membership.role)
    elif store is not None and user.is_platform_admin:
        store_out = serialize_store_brief(store, role="platform_admin")

    payload = {
        "user": serialize_user_auth(user, membership=membership, permissions=permissions),
        "store": store_out,
        "session": session,
    }
    return user, store, membership, access, refresh, payload, session


def refresh_session(*, refresh_token: str) -> tuple[User, Store | None, StoreMembership | None, str, str, dict[str, Any]]:
    try:
        payload = decode_token(refresh_token, expected_type="refresh")
    except ValueError as exc:
        raise ClientError("AUTH_REQUIRED", "Authentication required", 401) from exc

    jti = str(payload.get("jti") or "")
    if is_refresh_revoked(jti):
        raise ClientError("AUTH_REQUIRED", "Authentication required", 401)

    user_id = payload.get("user_id")
    if not user_id:
        raise ClientError("AUTH_REQUIRED", "Authentication required", 401)

    try:
        user = User.objects.get(pk=int(user_id))
    except (User.DoesNotExist, TypeError, ValueError) as exc:
        raise ClientError("AUTH_REQUIRED", "Authentication required", 401) from exc

    if not user.is_active:
        raise ClientError("USER_BLOCKED", "User is blocked", 403)
    if int(payload.get("sv") or 0) != user.session_version:
        raise ClientError("AUTH_REQUIRED", "Authentication required", 401)

    preferred = payload.get("store_id")
    preferred_id = int(preferred) if preferred is not None else None
    membership, store = resolve_current_membership(user, preferred_store_id=preferred_id)
    if not can_access_dashboard(user=user, membership=membership):
        raise ClientError("DASHBOARD_FORBIDDEN", "Dashboard access is not allowed for this account", 403)

    revoke_refresh_token(refresh_token)
    access, refresh = issue_tokens(user=user, store_id=store.id if store else None)
    session = build_session_payload(user=user, membership=membership, store=store)
    return user, store, membership, access, refresh, session


def get_user_from_access(token: str | None) -> User | None:
    if not token:
        return None
    try:
        payload = decode_token(token, expected_type="access")
    except ValueError:
        return None
    user_id = payload.get("user_id")
    if not user_id:
        return None
    try:
        user = User.objects.get(pk=int(user_id))
    except (User.DoesNotExist, TypeError, ValueError):
        return None
    return user if int(payload.get("sv") or 0) == user.session_version else None


def _build_me_payload(user: User, *, view: MeView) -> dict[str, Any]:
    store, membership = resolve_active_store(user)
    permissions = build_permissions(user=user, membership=membership)

    from .store_setup_services import serialize_market_setup

    current_store = None
    plan = None
    badges = {"orders": 0, "customers": 0}
    market_setup = serialize_market_setup(None)
    if store is not None:
        role = membership.role if membership else ("platform_admin" if user.is_platform_admin else "customer")
        current_store = serialize_current_store(
            store,
            role=role,
            include_currency=(view == "settings"),
            include_description=(view == "settings"),
        )
        plan = serialize_plan(store)
        badges = nav_badges(store, membership)
        market_setup = serialize_market_setup(store)

    from .media_services import user_photo_url

    photo_url = user_photo_url(user)
    payload: dict[str, Any] = {
        "id": user.id,
        "phone": user.phone,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "locale": user.locale,
        "timezone": user.timezone or "UTC",
        "is_platform_admin": user.is_platform_admin,
        "ops_role": user.ops_role or "",
        "account_status": account_status_for(user),
        "permissions": permissions,
        "current_store": current_store,
        "plan": plan,
        "nav_badges": badges,
        "market_setup": market_setup,
        "photo_url": photo_url,
    }
    if view == "settings":
        payload["email"] = user.email
        payload["notification_prefs"] = serialize_prefs(ensure_prefs(user))
    return payload


def me_payload(user: User, *, view: MeView = "shell") -> dict[str, Any]:
    if view not in {"shell", "settings"}:
        raise ClientError("VALIDATION_ERROR", "Invalid view", 422)

    if view == "shell":
        key = _me_shell_cache_key(user.id)
        try:
            raw = get_redis().get(key)
            if raw:
                return json.loads(raw)
        except Exception:
            logger.warning("me_shell_cache_get_failed user_id=%s", user.id, exc_info=True)

        data = _build_me_payload(user, view="shell")
        try:
            get_redis().setex(key, ME_SHELL_CACHE_TTL, json.dumps(data, separators=(",", ":")))
        except Exception:
            logger.warning("me_shell_cache_set_failed user_id=%s", user.id, exc_info=True)
        return data

    return _build_me_payload(user, view="settings")


def list_stores_for_user(user: User) -> dict[str, Any]:
    key = _stores_list_cache_key(user.id)
    try:
        raw = get_redis().get(key)
        if raw:
            return json.loads(raw)
    except Exception:
        logger.warning("stores_list_cache_get_failed user_id=%s", user.id, exc_info=True)

    if user.is_platform_admin:
        membership_map = {
            m.store_id: m.role
            for m in StoreMembership.objects.filter(user=user, is_active=True).only("store_id", "role")
        }
        items = []
        for s in Store.objects.order_by("name", "id"):
            role = membership_map.get(s.id, "platform_admin")
            items.append(serialize_store_brief(s, role=role))
        data = {"items": items}
    else:
        items = [
            serialize_store_brief(m.store, role=m.role)
            for m in StoreMembership.objects.filter(user=user, is_active=True)
            .select_related("store")
            .order_by("store__name", "store_id")
        ]
        data = {"items": items}

    try:
        get_redis().setex(key, STORES_LIST_CACHE_TTL, json.dumps(data, separators=(",", ":")))
    except Exception:
        logger.warning("stores_list_cache_set_failed user_id=%s", user.id, exc_info=True)
    return data


def select_store(*, user: User, store_id: int) -> tuple[dict[str, Any], dict[str, Any], list[str], str, str]:
    store, membership = require_store_access(user, store_id, roles=tuple(DASHBOARD_ROLES))

    effective_membership = (
        membership if membership and membership.role in DASHBOARD_ROLES else None
    )
    if not can_access_dashboard(user=user, membership=effective_membership):
        raise ClientError("DASHBOARD_FORBIDDEN", "Dashboard access is not allowed for this account", 403)

    user.current_store = store
    user.save(update_fields=["current_store"])
    invalidate_user_read_cache(user.id)

    if effective_membership is not None:
        role = effective_membership.role
    else:
        role = "platform_admin"

    permissions = build_permissions(user=user, membership=effective_membership)
    session = build_session_payload(
        user=user,
        membership=effective_membership,
        store=store,
    )
    access, refresh = issue_tokens(user=user, store_id=store.id)
    current = serialize_current_store(store, role=role, include_currency=True)
    return (
        {
            "current_store": current,
            "session": session,
            "permissions": permissions,
        },
        session,
        permissions,
        access,
        refresh,
    )


def auth_session_payload(user: User | None) -> dict[str, Any]:
    if user is None:
        return {"authenticated": False, "session": None}
    if not user.is_active:
        return {"authenticated": False, "session": None}
    membership, store = resolve_current_membership(user)
    if not can_access_dashboard(user=user, membership=membership):
        return {"authenticated": False, "session": None}
    session = build_session_payload(user=user, membership=membership, store=store)
    return {"authenticated": True, "session": session}


def change_password(
    user: User,
    *,
    current_password: str,
    new_password: str,
) -> dict[str, Any]:
    if user.is_partner:
        raise ClientError("CREDENTIALS_MANAGED", "Your login and password are managed by StarPay", 403)
    current = (current_password or "").strip()
    nxt = (new_password or "").strip()
    if not current:
        raise ClientError("VALIDATION_ERROR", "Current password is required", 422)
    if len(nxt) < 6:
        raise ClientError("VALIDATION_ERROR", "Password must be at least 6 characters", 422)
    if not user.check_password(current):
        raise ClientError("INVALID_PASSWORD", "Current password is incorrect", 400)
    if user.check_password(nxt):
        raise ClientError("VALIDATION_ERROR", "New password must be different", 422)
    user.set_password(nxt)
    user.save(update_fields=["password"])
    invalidate_user_read_cache(user.id)
    return {"ok": True}


def patch_me(
    user: User,
    *,
    first_name: str | None = None,
    last_name: str | None = None,
    photo_url: str | None = None,
    photo_media_id: str | None = None,
    locale: str | None = None,
    timezone_name: str | None = None,
) -> dict[str, Any]:
    from .media_services import attach_user_photo
    from .utils_timezone import is_valid_iana_timezone

    update_fields: list[str] = []
    if first_name is not None:
        cleaned = first_name.strip()
        if not cleaned:
            raise ClientError("INVALID_NAME", "First name is required", 400)
        user.first_name = cleaned[:150]
        update_fields.append("first_name")
    if last_name is not None:
        user.last_name = last_name.strip()[:150]
        update_fields.append("last_name")
    # Prefer MediaAsset binding; legacy photo_url only when media id not provided.
    if photo_media_id is not None:
        attach_user_photo(user=user, media_id=photo_media_id)
    elif photo_url is not None:
        user.photo_url = (photo_url or "")[:512]
        update_fields.append("photo_url")
    if locale is not None:
        loc = _normalize_locale(locale)
        if loc != (user.locale or ""):
            user.locale = loc
            update_fields.append("locale")
    if timezone_name is not None:
        tz = timezone_name.strip()[:64]
        if not tz or not is_valid_iana_timezone(tz):
            raise ClientError("INVALID_TIMEZONE", "Invalid timezone", 400)
        if tz != (user.timezone or "").strip():
            user.timezone = tz
            update_fields.append("timezone")
    if update_fields:
        user.save(update_fields=update_fields)
        invalidate_user_read_cache(user.id)
    elif photo_media_id is not None:
        invalidate_user_read_cache(user.id)
    return me_payload(user, view="settings")


def patch_notification_prefs(user: User, data: dict[str, Any]) -> dict[str, Any]:
    prefs = patch_prefs(user, data)
    invalidate_user_read_cache(user.id)
    return prefs


def patch_current_store(
    user: User,
    *,
    name: str | None = None,
    description: str | None = None,
) -> dict[str, Any]:
    store, membership = resolve_active_store(user)
    if store is None:
        raise ClientError("STORE_REQUIRED", "No active store selected", 404)
    require_store_access(user, store.id, roles=tuple(DASHBOARD_ROLES))

    update_fields: list[str] = []
    if name is not None:
        cleaned = name.strip()
        if not cleaned:
            raise ClientError("VALIDATION_ERROR", "Store name is required", 422)
        store.name = cleaned[:128]
        update_fields.append("name")
    if description is not None:
        store.description = (description or "")[:200]
        update_fields.append("description")
    if update_fields:
        update_fields.append("updated_at")
        store.save(update_fields=update_fields)
        invalidate_user_read_cache(user.id)

    role = membership.role if membership else ("platform_admin" if user.is_platform_admin else "customer")
    return serialize_current_store(
        store,
        role=role,
        include_currency=True,
        include_description=True,
    )


def mark_user_nav_seen(user: User, *, section: str) -> dict[str, int]:
    store, membership = resolve_active_store(user)
    if store is None or membership is None:
        raise ClientError("STORE_REQUIRED", "No active store selected", 404)
    badges = mark_nav_seen(store, membership, section=section)
    invalidate_user_read_cache(user.id)
    return badges
