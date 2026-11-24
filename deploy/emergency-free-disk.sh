#!/usr/bin/env bash
# VPS disk 100% — same rules as vps-disk-maintenance.sh, always aggressive.
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
AGGRESSIVE=1 exec bash "${DIR}/vps-disk-maintenance.sh"