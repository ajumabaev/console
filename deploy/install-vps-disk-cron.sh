#!/usr/bin/env bash
# Daily disk maintenance — system cron as root, or user crontab for GH Actions runner.
set -euo pipefail

ROOT="${1:-/opt/apps/storebox}"
SCRIPT="${ROOT}/deploy/vps-disk-maintenance.sh"
MARKER="storebox-disk-maintenance"

if [[ ! -f "$SCRIPT" ]]; then
  echo "missing ${SCRIPT}" >&2
  exit 1
fi
chmod 0755 "$SCRIPT"

CRON_LINE="15 4 * * * AGGRESSIVE=0 ${SCRIPT}"

if [[ "$(id -u)" -eq 0 ]]; then
  LOG="/var/log/storebox-disk-maintenance.log"
  CRON_FILE="/etc/cron.d/storebox-disk"
  cat >"$CRON_FILE" <<EOF
# StoreBox: docker log cap + conditional image prune
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin
${CRON_LINE} >> ${LOG} 2>&1
EOF
  chmod 0644 "$CRON_FILE"
  touch "$LOG"
  chmod 0644 "$LOG"
  echo "Installed ${CRON_FILE} (log ${LOG})"
  exit 0
fi

LOG="${ROOT}/logs/disk-maintenance.log"
mkdir -p "${ROOT}/logs"
touch "$LOG"

TMP="$(mktemp)"
{
  crontab -l 2>/dev/null | grep -v "${MARKER}" | grep -v "vps-disk-maintenance.sh" || true
  echo "${CRON_LINE} >> ${LOG} 2>&1 # ${MARKER}"
} >"$TMP"
crontab "$TMP"
rm -f "$TMP"

echo "Installed user crontab for $(whoami) (log ${LOG})"
echo "Test: ${SCRIPT}"