#!/bin/bash
set -euo pipefail
cd /opt/apps/storebox
dc() {
  docker compose --env-file .env --env-file deploy/images.env \
    -f docker-compose.yml -f docker-compose.prod.yml -f docker-compose.proxy.yml "$@"
}
dc up -d --no-build --pull never
sleep 20
dc ps
echo "--- caddy health ---"
docker exec storebox-caddy wget -qO- http://127.0.0.1/.caddy-health
echo
echo "--- backend health ---"
docker exec storebox-backend-1 python -c 'import urllib.request; print(urllib.request.urlopen("http://127.0.0.1:8000/api/health", timeout=5).read())'
echo "--- stats ---"
docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.CPUPerc}}'
free -h
docker network inspect web-proxy --format '{{range .Containers}}{{.Name}} {{end}}'
echo STACK_OK
