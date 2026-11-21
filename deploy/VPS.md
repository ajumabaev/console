# StoreBox VPS (MVPS)

Host: `86.107.197.220` (Ubuntu). App path: `/opt/apps/storebox`.
Edge proxy: `/opt/caddy-proxy` (multi-app). Docker network: `web-proxy`.

## SSH

- Key-only (`PasswordAuthentication no`). Home allowlist: `185.213.230.29/32`.
- Local key: `~/.ssh/id_ed25519` (comment `storebox-vps`).
- If home IP changes:

```bash
ufw allow from NEW_IP/32 to any port 22 proto tcp comment 'home-ssh'
ufw status numbered   # delete old home-ssh rule by number
ufw delete N
```

- Break-glass: MVPS panel **Console**. Console password (rotated at bootstrap) lived once in `/root/.console-password-once` — copy via console then `rm` it.

## Firewall

- 22: home IP only.
- 80/443: Cloudflare IP ranges only (see script below).
- No published Postgres/Redis/app ports on the host.

Refresh Cloudflare UFW rules (monthly cron recommended):

```bash
HOME_SSH_IP=185.213.230.29/32 bash /opt/caddy-proxy/scripts/update-cloudflare-ufw.sh
```

## Cloudflare DNS

- `A` `@` → `86.107.197.220` (proxied / orange cloud).
- `A` or `CNAME` `*` → same (proxied) for `*.storebox.com.uz` storefronts.
- SSL/TLS mode: **Full** (origin uses Caddy `tls internal`).
- Always Use HTTPS: on.

## Central Caddy

```bash
cd /opt/caddy-proxy
docker compose up -d
# Add future apps: sites/<app>.caddy → reverse_proxy <app>-caddy:80
```

## Deploy (NikoVella-style)

1. GitHub Actions `deploy.yml` builds/pushes `ghcr.io/<owner>/storebox-backend` + `storebox-frontend`.
2. Self-hosted runner label `vps` on this machine pulls images and runs `scripts/vps-deploy.sh`.
3. Compose merge: `docker-compose.yml` + `docker-compose.prod.yml` + `docker-compose.proxy.yml`.

Manual:

```bash
cd /opt/apps/storebox
export GHCR_USER=... GHCR_TOKEN=...   # or docker login ghcr.io
# ensure deploy/images.env has STOREBOX_*_IMAGE
bash scripts/vps-deploy.sh
```

## Memory

Prod overlay caps the StoreBox stack ≈ 1.5G (db 256, redis 96, backend 400, celery 280+96, frontend 320, app-caddy 64) so OS + `caddy-proxy` + idle runner fit in 2G.
