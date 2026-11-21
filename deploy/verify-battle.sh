#!/bin/bash
set -euo pipefail
cd /opt/apps/storebox
echo "=== images.env ==="
cat deploy/images.env
echo "=== compose ps ==="
docker compose --env-file .env --env-file deploy/images.env \
  -f docker-compose.yml -f docker-compose.prod.yml -f docker-compose.proxy.yml ps
echo "=== health ==="
docker exec storebox-caddy wget -qO- http://127.0.0.1/.caddy-health
echo
docker exec storebox-backend-1 python -c 'import urllib.request; print(urllib.request.urlopen("http://127.0.0.1:8000/api/health", timeout=5).read().decode())'
echo "=== running images ==="
docker inspect storebox-backend-1 storebox-frontend-1 --format '{{.Name}} {{.Config.Image}}'
echo "=== proxy ==="
docker exec caddy-proxy wget -qO- http://storebox-caddy/.caddy-health
echo
curl -skI --resolve storebox.com.uz:443:127.0.0.1 https://storebox.com.uz/ | head -12
# Must be GHCR, not local
grep -q 'ghcr.io/' deploy/images.env
docker inspect storebox-backend-1 --format '{{.Config.Image}}' | grep -q 'ghcr.io/'
echo VERIFY_OK
