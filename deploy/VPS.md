# StoreBox VPS (MVPS)

Host: `86.107.197.220` (Ubuntu). App path: `/opt/apps/storebox`.
Edge proxy: `/opt/caddy-proxy` (multi-app). Docker network: `web-proxy`.

## SSH

- Key-only (`PasswordAuthentication no`). Home allowlist: one `/32` per home IP (refresh via **Actions → VPS ops** → `allow_ssh_ip`, or `gh workflow run "VPS ops" -f allow_ssh_ip=$(curl -s api.ipify.org)`).
- Local key: `~/.ssh/id_ed25519` (comment `storebox-vps`).
- If home IP changes:

```bash
ufw allow from NEW_IP/32 to any port 22 proto tcp comment 'home-ssh'
ufw status numbered   # delete old home-ssh rule by number
ufw delete N
```

- Break-glass: MVPS panel **Console**. Console password (rotated at bootstrap) lived once in `/root/.console-password-once` — copy via console then `rm` it.

## Emergency (Redis MISCONF / 500 / deploy runner stuck)

Symptoms: logs `MISCONF Redis ... unable to persist`, Postgres `not yet accepting connections`, GH Actions **Waiting for a runner**.

On the VPS (SSH or MVPS console):

```bash
cd /opt/apps/storebox
bash deploy/recover-vps-stack.sh   # after pull; or run commands inside the script
```

Or one-shot Redis unblock (until next recreate):

```bash
source .env
docker compose --env-file .env --env-file deploy/images.env \
  -f docker-compose.yml -f docker-compose.prod.yml -f docker-compose.proxy.yml \
  exec -T redis redis-cli -a "$REDIS_PASSWORD" CONFIG SET stop-writes-on-bgsave-error no
docker compose ... restart redis db backend celery_worker celery_beat
sudo systemctl restart 'actions.runner.*' 2>/dev/null || true
df -h
bash deploy/emergency-free-disk.sh
```

After merge: **Actions → VPS ops** → `recover_stack` + `recreate_backend`.

## Disk maintenance (cron)

Daily **04:15 UTC**: truncate large docker logs, vacuum journal, and **prune unused images** when disk ≥70% or on Sundays.

`/opt/apps/storebox` is **not a git clone** on prod — `deploy/` is rsync’d from GitHub Actions on each deploy.

**One-time install** (SSH root, after deploy syncs scripts):

```bash
cd /opt/apps/storebox
# Root → /etc/cron.d + /var/log/... ; runner user → crontab + logs/disk-maintenance.log
bash deploy/install-vps-disk-cron.sh /opt/apps/storebox
bash deploy/vps-disk-maintenance.sh
tail /opt/apps/storebox/logs/disk-maintenance.log 2>/dev/null || tail /var/log/storebox-disk-maintenance.log
```

Or **Actions → VPS ops** → `install_disk_cron` (after workflow is on `main`).

Manual aggressive run: `sudo AGGRESSIVE=1 bash deploy/vps-disk-maintenance.sh`

## Firewall

- 22: home IP only.
- 80/443: Cloudflare IP ranges only (see script below).
- No published Postgres/Redis/app ports on the host.

Refresh Cloudflare UFW rules (monthly cron recommended):

```bash
HOME_SSH_IP=185.213.229.36/32 bash /opt/caddy-proxy/scripts/update-cloudflare-ufw.sh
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

## Bootstrap accounts (GitHub Actions → VPS ops)

Two separate flows — **never** use the platform admin workflow for a merchant phone.

| Input | Script | Result |
|-------|--------|--------|
| `platform_admin_phone` + password | `deploy/bootstrap-platform-admin.sh` | `is_platform_admin=True`, no store |
| `store_owner_phone` + password + `store_owner_name` | `deploy/bootstrap-store-owner.sh` | Owner + store, `is_platform_admin=False` |

- Platform admin **will abort** if the phone already exists as a merchant unless `platform_admin_allow_promote` is enabled.
- After bootstrap, **change passwords** in the dashboard (passwords appear in workflow inputs).

Example test merchant: phone `+998974888148`, store name `Demo Store` via `store_owner_*` inputs only.

## Memory

Prod overlay caps the StoreBox stack ≈ 1.5G (db 256, redis 96, backend 400, celery 280+96, frontend 320, app-caddy 64) so OS + `caddy-proxy` + idle runner fit in 2G.
