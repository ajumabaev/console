#!/bin/bash
# Generate /opt/apps/console/.env for production (idempotent if file exists).
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/apps/console}"
ENV_FILE="${APP_DIR}/.env"

if [[ -f "$ENV_FILE" ]]; then
  echo "[env] exists: $ENV_FILE (not overwriting)"
  exit 0
fi

rand() { openssl rand -base64 "$1" | tr -d '/+=\n' | head -c "$2"; }

SECRET_KEY="$(rand 48 50)"
INTERNAL_SERVICE_TOKEN="$(rand 32 40)"
# Fernet key: 32 url-safe base64-encoded bytes (44 chars with padding)
FERNET_KEY="$(openssl rand -base64 32 | tr '+/' '-_')"
POSTGRES_PASSWORD="$(rand 24 32)"
REDIS_PASSWORD="$(rand 24 32)"

mkdir -p "$APP_DIR"
umask 077
cat >"$ENV_FILE" <<EOF
ENVIRONMENT=production
PUBLIC_ORIGIN=https://console.jumabaev.com
WEBHOOK_BASE_URL=https://console.jumabaev.com
STOREFRONT_BASE_DOMAIN=console.jumabaev.com
SECRET_KEY=${SECRET_KEY}
INTERNAL_SERVICE_TOKEN=${INTERNAL_SERVICE_TOKEN}
FERNET_KEY=${FERNET_KEY}
POSTGRES_DB=storebox
POSTGRES_USER=storebox
POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
REDIS_PASSWORD=${REDIS_PASSWORD}
CADDY_SITE_ADDRESS=:80
NEXT_PUBLIC_DESIGN_MODE=0
EOF
chmod 600 "$ENV_FILE"
echo "[env] wrote $ENV_FILE"
