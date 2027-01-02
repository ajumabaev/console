#!/usr/bin/env bash
# Pull pre-built GHCR images and restart Console on VPS (no docker build on server).
# Always merges proxy overlay (container_name console-caddy → web-proxy).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

COMPOSE_ENV=(--env-file .env)
COMPOSE_FILES=(-f docker-compose.yml -f docker-compose.prod.yml -f docker-compose.proxy.yml)

if [[ -f deploy/images.env ]]; then
  COMPOSE_ENV+=(--env-file deploy/images.env)
  set -a
  # shellcheck disable=SC1091
  source deploy/images.env
  set +a
fi

require_var() {
  local name="$1"
  if [[ -z "${!name:-}" ]]; then
    echo "[vps-deploy] Missing required image variable: ${name}" >&2
    echo "[vps-deploy] Set it in deploy/images.env or export before running." >&2
    exit 1
  fi
}

require_var CONSOLE_BACKEND_IMAGE
require_var CONSOLE_FRONTEND_IMAGE

require_ghcr() {
  local name="$1"
  local value="${!name}"
  if [[ "${value}" != ghcr.io/* ]]; then
    echo "[vps-deploy] ${name} must be a ghcr.io image (got: ${value})" >&2
    echo "[vps-deploy] Refusing local/build tags on production VPS." >&2
    exit 1
  fi
}
require_ghcr CONSOLE_BACKEND_IMAGE
require_ghcr CONSOLE_FRONTEND_IMAGE

echo "[vps-deploy] Backend  → ${CONSOLE_BACKEND_IMAGE}"
echo "[vps-deploy] Frontend → ${CONSOLE_FRONTEND_IMAGE}"

if [[ -n "${GHCR_TOKEN:-}" && -n "${GHCR_USER:-}" ]]; then
  echo "${GHCR_TOKEN}" | docker login ghcr.io -u "${GHCR_USER}" --password-stdin
elif [[ -n "${GH_TOKEN:-}" && -n "${GH_USER:-}" ]]; then
  echo "${GH_TOKEN}" | docker login ghcr.io -u "${GH_USER}" --password-stdin
fi

# shellcheck disable=SC1091
source "${ROOT}/scripts/docker-pull-retry.sh"

docker network inspect web-proxy >/dev/null 2>&1 || docker network create web-proxy
docker network inspect admin_net >/dev/null 2>&1 || docker network create admin_net

dc() {
  docker compose "${COMPOSE_ENV[@]}" "${COMPOSE_FILES[@]}" "$@"
}

echo "[vps-deploy] ensure db is up"
dc pull db
dc up -d --no-build --pull missing db
for _ in $(seq 1 40); do
  if dc exec -T db sh -c 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"' >/dev/null 2>&1; then
    break
  fi
  sleep 2
done
dc exec -T db sh -c 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"'

echo "[vps-deploy] migrate"
dc run --rm --no-deps backend python /app/scripts/inject_host_env.py python manage.py migrate --noinput

if [[ "${VPS_DEPLOY_SKIP_PULL:-}" == "1" ]]; then
  echo "[vps-deploy] Using local app images only (--pull never)"
  dc up -d --no-build --pull never --wait
else
  docker_pull_retry "${CONSOLE_BACKEND_IMAGE}"
  docker_pull_retry "${CONSOLE_FRONTEND_IMAGE}"
  dc up -d --no-build --wait
fi

# Ensure app-caddy can resolve backend/frontend on compose edge network.
BACKEND_CID="$(dc ps -q backend | head -1)"
if [[ -n "${BACKEND_CID}" ]]; then
  # Never admin_net: StarPay's backend is also aliased `backend` there.
  APP_NET="$(docker inspect "${BACKEND_CID}" --format '{{range $k,$v := .NetworkSettings.Networks}}{{println $k}}{{end}}' | grep -v -E '^(web-proxy|admin_net)$' | head -1 || true)"
  if [[ -n "${APP_NET}" ]]; then
    echo "[vps-deploy] ensure console-caddy on ${APP_NET}"
    docker network connect "${APP_NET}" console-caddy 2>/dev/null || true
  fi
fi

dc exec -T caddy wget -qO- http://127.0.0.1/.caddy-health >/dev/null
dc exec -T backend python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=5)"
echo "[vps-deploy] read-only health checks ok"
echo "[vps-deploy] Done."
