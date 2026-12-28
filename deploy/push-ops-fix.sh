#!/bin/bash
set -eu
copy() {
  local src="$1"
  local container="$2"
  shift 2
  for f in "$@"; do
    docker cp "$src/$f" "$container:/app/apps/core/$f"
  done
}
STAR=/tmp/starpay-ops
BIT=/tmp/bitz-ops
mkdir -p "$STAR" "$BIT"
for f in ops_internal.py ops_settings.py ops_alerts.py order_notify.py; do
  :
done
# files are uploaded next to this script's expectations
for c in starpay-backend-1 starpay-celery_worker-1 starpay-celery_beat-1; do
  copy "$STAR" "$c" ops_alerts.py order_notify.py ops_internal.py ops_settings.py
done
for c in bitz-backend-1 bitz-celery_worker-1 bitz-celery_beat-1; do
  copy "$BIT" "$c" ops_alerts.py order_notify.py ops_internal.py ops_settings.py
done
docker exec starpay-backend-1 python manage.py shell -c 'import apps.core.ops_internal, apps.core.order_notify, apps.core.ops_alerts; print("starpay-ok")'
docker exec bitz-backend-1 python manage.py shell -c 'import apps.core.ops_internal, apps.core.order_notify, apps.core.ops_alerts; print("bitz-ok")'
docker restart starpay-backend-1 bitz-backend-1 starpay-celery_worker-1 bitz-celery_worker-1 starpay-celery_beat-1 bitz-celery_beat-1
echo push-ok
