#!/bin/sh
# Ephemeral cache on 25GB VPS: AOF only, no RDB snapshots (avoids MISCONF on full disk).
# Sourced by compose command — password comes from REDIS_PASSWORD env.
set -eu
: "${REDIS_PASSWORD:?REDIS_PASSWORD required}"
exec redis-server \
  --requirepass "${REDIS_PASSWORD}" \
  --appendonly yes \
  --appendfsync everysec \
  --save "" \
  --stop-writes-on-bgsave-error no \
  --maxmemory 64mb \
  --maxmemory-policy allkeys-lru