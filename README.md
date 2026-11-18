# StoreBox

Telegram store platform: multi-tenant SaaS dashboard + public storefront Mini App.

Stack: **Next.js** (`frontend/`) + **Django** (`backend/`) + Postgres + Redis, via Docker Compose.

## Quick start

```bash
cp .env.example .env
# Fill SECRET_KEY, INTERNAL_SERVICE_TOKEN, POSTGRES_*, REDIS_PASSWORD, PUBLIC_ORIGIN

npm run up:dev
```

- Site: `PUBLIC_ORIGIN` (default `http://127.0.0.1:3000`)
- API: `PUBLIC_ORIGIN/api` (proxied) / backend `:8000`
- Dev compose: frontend hot-reload on `:3000`, backend on `:8000`

Useful scripts:

| Script | Action |
|--------|--------|
| `npm run up:dev` | Build & start db, redis, backend, frontend (dev) |
| `npm run down` | Stop containers |
| `npm run logs` | Tail logs |
| `npm run migrate` | Apply Django migrations |
| `npm run lint` | Frontend `tsc --noEmit` |

## Layout

```
storebox/
  frontend/     Next.js App Router — landing, dashboard, market (`/s/[slug]`)
  backend/      Django + Ninja API
  docker-compose.yml
  docker-compose.dev.yml
  .env.example
```

## Notes

- Never commit `.env` — only `.env.example`.
- Django Admin is disabled; platform admin uses the Next.js dashboard.
- Storefront market lives under `frontend/src/market/` (StoreBox brand).
- Telegram bot webhook/profile sync needs outbound access to `api.telegram.org`.
