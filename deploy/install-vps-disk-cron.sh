#!/usr/bin/env bash
# Install daily disk maintenance cron on the StoreBox VPS (run as root once).
set -euo pipefail

ROOT="${1:-/opt/apps/storebox}"
SCRIPT="${ROOT}/deploy/vps-disk-maintenance.sh"

if [[ ! -f "$SCRIPT" ]]; then
  echo "missing ${SCRIPT}" >&2
  exit 1
fi
chmod 0755 "$SCRIPT"

CRON_FILE="/etc/cron.d/storebox-disk"
cat >"$CRON_FILE" <<EOF
# StoreBox: docker log cap + conditional image prune (see deploy/vps-disk-maintenance.sh)
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin
15 4 * * * root AGGRESSIVE=0 ${SCRIPT} >> /var/log/storebox-disk-maintenance.log 2>&1
EOF
chmod 0644 "$CRON_FILE"
touch /var/log/storebox-disk-maintenance.log
chmod 0644 /var/log/storebox-disk-maintenance.log

echo "Installed ${CRON_FILE}"
echo "Log: /var/log/storebox-disk-maintenance.log"
echo "Test now: ${SCRIPT}"