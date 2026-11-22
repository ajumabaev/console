#!/bin/sh
set -e

if [ "$(id -u)" = 0 ]; then
  mkdir -p /app/media /app/staticfiles
  chown -R appuser:appuser /app/media /app/staticfiles 2>/dev/null || true
  exec su-exec appuser "$@"
fi

exec "$@"