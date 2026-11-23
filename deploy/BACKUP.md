# StoreBox backups

## Postgres

```bash
# From repo root (dev or prod compose stack running):
npm run backup:db
# Or:
docker compose -f docker-compose.yml exec -T db \
  sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > backup-$(date +%Y%m%d).sql
```

Restore:

```bash
cat backup-YYYYMMDD.sql | docker compose exec -T db \
  sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

Schedule daily `pg_dump` to off-box storage (S3 / B2). Target RPO: 24h.

## Media

Named volume `backend_media`. Snapshot with:

```bash
docker run --rm -v storebox_backend_media:/data -v "$PWD":/backup alpine \
  tar czf /backup/media-$(date +%Y%m%d).tgz -C /data .
```

When `USE_R2_MEDIA` is set (public + private buckets), media lives in Cloudflare R2 — use bucket versioning + lifecycle instead of the `backend_media` volume tarball.

## Celery / Redis

Redis AOF is on; still treat Redis as ephemeral (carts/rate-limits). Do not rely on Redis for durable backups.
