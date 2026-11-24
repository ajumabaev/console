#!/usr/bin/env bash
# VPS disk 100% — free space without touching named data volumes (postgres/redis/media).
set -euo pipefail

echo "=== before ==="
df -h /

echo "=== docker usage ==="
docker system df 2>/dev/null || true

echo "=== truncate huge container logs ==="
find /var/lib/docker/containers -name '*-json.log' -size +5M -print -exec truncate -s 2M {} \; 2>/dev/null || true

echo "=== prune unused docker (not volumes in use) ==="
docker container prune -f 2>/dev/null || true
docker image prune -af 2>/dev/null || true
docker builder prune -af 2>/dev/null || true
docker network prune -f 2>/dev/null || true

echo "=== apt / journal ==="
apt-get clean 2>/dev/null || true
journalctl --vacuum-size=80M 2>/dev/null || true

echo "=== largest under /var/lib/docker ==="
du -xh /var/lib/docker 2>/dev/null | sort -h | tail -15 || true

echo "=== after ==="
df -h /
echo DISK_FREE_DONE