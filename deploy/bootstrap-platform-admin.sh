#!/usr/bin/env bash
# Upsert platform admin (is_platform_admin) by phone — run on VPS via docker compose exec.
set -euo pipefail

: "${ADMIN_PHONE:?ADMIN_PHONE required}"
: "${ADMIN_PASSWORD:?ADMIN_PASSWORD required}"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

COMPOSE=(docker compose --env-file .env --env-file deploy/images.env
  -f docker-compose.yml -f docker-compose.prod.yml -f docker-compose.proxy.yml)

export ADMIN_PHONE ADMIN_PASSWORD
export ADMIN_FIRST_NAME="${ADMIN_FIRST_NAME:-Platform}"
export ADMIN_LAST_NAME="${ADMIN_LAST_NAME:-Admin}"

"${COMPOSE[@]}" exec -T \
  -e ADMIN_PHONE -e ADMIN_PASSWORD -e ADMIN_FIRST_NAME -e ADMIN_LAST_NAME \
  backend python - <<'PY'
import os

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
import django

django.setup()

from apps.core.models import User
from apps.core.phones import normalize_uz_phone

phone = normalize_uz_phone(os.environ["ADMIN_PHONE"])
password = os.environ["ADMIN_PASSWORD"]
first = (os.environ.get("ADMIN_FIRST_NAME") or "Platform").strip()[:150]
last = (os.environ.get("ADMIN_LAST_NAME") or "Admin").strip()[:150]

user = User.objects.filter(phone=phone).first()
allow_promote = os.environ.get("ALLOW_PROMOTE", "").strip() == "1"

if user is None:
    user = User.objects.create_superuser(
        phone=phone,
        password=password,
        first_name=first,
        last_name=last,
    )
    created = True
else:
    if not user.is_platform_admin and not allow_promote:
        raise SystemExit(
            "platform_admin_bootstrap_abort: user exists as merchant/owner. "
            "Set ALLOW_PROMOTE=1 only to intentionally grant platform admin."
        )
    user.set_password(password)
    user.is_platform_admin = True
    user.is_active = True
    user.first_name = first or user.first_name
    user.last_name = last or user.last_name
    created = False

user.phone_verified = True
user.account_frozen = False
user.save(update_fields=None)

# Never log password.
print("platform_admin_ok", "created" if created else "updated", f"id={user.id}", f"phone={phone}")
PY