#!/bin/sh
set -e
cd /opt/apps/starpay
sed -i 's/\r$//' frontend/src/lib/boot-scripts.ts frontend/src/components/route-warmup.tsx
docker compose -f docker-compose.yml -f docker-compose.prod.yml -f docker-compose.proxy.yml build frontend
docker compose -f docker-compose.yml -f docker-compose.prod.yml -f docker-compose.proxy.yml up -d --no-deps frontend
i=0
while [ "$i" -lt 25 ]; do
  if docker exec starpay-frontend-1 wget -qO- http://127.0.0.1:3000/ru/shop >/dev/null 2>&1; then
    echo SHOP_NET_OK
    exit 0
  fi
  i=$((i + 1))
  sleep 2
done
echo SHOP_NET_WAIT_FAIL
exit 1
