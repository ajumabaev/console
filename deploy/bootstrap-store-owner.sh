#!/usr/bin/env bash
# Upsert merchant owner (is_platform_admin=false) + store + owner membership — VPS via compose exec.
set -euo pipefail

: "${OWNER_PHONE:?OWNER_PHONE required}"
: "${OWNER_PASSWORD:?OWNER_PASSWORD required}"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

COMPOSE=(docker compose --env-file .env --env-file deploy/images.env
  -f docker-compose.yml -f docker-compose.prod.yml -f docker-compose.proxy.yml)

export OWNER_PHONE OWNER_PASSWORD
export OWNER_FIRST_NAME="${OWNER_FIRST_NAME:-Demo}"
export OWNER_LAST_NAME="${OWNER_LAST_NAME:-Owner}"
export STORE_NAME="${STORE_NAME:-Demo Store}"

"${COMPOSE[@]}" exec -T \
  -e OWNER_PHONE -e OWNER_PASSWORD -e OWNER_FIRST_NAME -e OWNER_LAST_NAME -e STORE_NAME \
  backend python - <<'PY'
import os

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
import django

django.setup()

from django.db import transaction

from apps.core.models import Store, StoreMembership, User
from apps.core.phones import normalize_uz_phone
from apps.core.services import _unique_slug

phone = normalize_uz_phone(os.environ["OWNER_PHONE"])
password = os.environ["OWNER_PASSWORD"]
first = (os.environ.get("OWNER_FIRST_NAME") or "Demo").strip()[:150]
last = (os.environ.get("OWNER_LAST_NAME") or "Owner").strip()[:150]
store_name = (os.environ.get("STORE_NAME") or "Demo Store").strip()[:128] or first

user = User.objects.filter(phone=phone).first()
created = False

if user is None:
    with transaction.atomic():
        user = User.objects.create_user(
            phone=phone,
            password=password,
            first_name=first,
            last_name=last,
            locale="ru",
        )
        user.phone_verified = True
        user.account_frozen = False
        user.is_platform_admin = False
        user.save(update_fields=["phone_verified", "account_frozen", "is_platform_admin"])

        store = Store.objects.create(
            name=store_name,
            slug=_unique_slug(store_name),
            status=Store.Status.ACTIVE,
            currency="UZS",
        )
        StoreMembership.objects.create(
            user=user,
            store=store,
            role=StoreMembership.Role.OWNER,
            is_active=True,
        )
        user.current_store = store
        user.save(update_fields=["current_store"])
    created = True
    store_id = store.id
else:
    if user.is_platform_admin:
        raise SystemExit(
            "bootstrap_store_owner_abort: phone belongs to platform admin — "
            "use a different phone or dedicated merchant account"
        )
    user.set_password(password)
    user.is_platform_admin = False
    user.is_active = True
    user.phone_verified = True
    user.account_frozen = False
    user.first_name = first or user.first_name
    user.last_name = last or user.last_name
    user.save()

    membership = (
        StoreMembership.objects.filter(
            user=user,
            role=StoreMembership.Role.OWNER,
            is_active=True,
        )
        .select_related("store")
        .order_by("id")
        .first()
    )
    if membership is None:
        with transaction.atomic():
            store = Store.objects.create(
                name=store_name,
                slug=_unique_slug(store_name),
                status=Store.Status.ACTIVE,
                currency="UZS",
            )
            StoreMembership.objects.create(
                user=user,
                store=store,
                role=StoreMembership.Role.OWNER,
                is_active=True,
            )
            user.current_store = store
            user.save(update_fields=["current_store"])
        store_id = store.id
    else:
        store_id = membership.store_id
        if user.current_store_id != store_id:
            user.current_store_id = store_id
            user.save(update_fields=["current_store"])

print(
    "store_owner_ok",
    "created" if created else "updated",
    f"id={user.id}",
    f"phone={phone}",
    f"store_id={store_id}",
    f"is_platform_admin={user.is_platform_admin}",
)
PY