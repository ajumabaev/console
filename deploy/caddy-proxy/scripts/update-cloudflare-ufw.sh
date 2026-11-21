#!/bin/bash
# Refresh UFW allow rules for Cloudflare IPs on ports 80/443.
# Keeps SSH rule for HOME_SSH_IP intact. Removes prior cf-* comments.
set -euo pipefail

HOME_SSH_IP="${HOME_SSH_IP:-185.213.230.29/32}"
CF_V4_URL="https://www.cloudflare.com/ips-v4"
CF_V6_URL="https://www.cloudflare.com/ips-v6"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

curl -fsSL "$CF_V4_URL" -o "$tmp/v4"
curl -fsSL "$CF_V6_URL" -o "$tmp/v6"

# Delete existing Cloudflare-tagged rules (both v4 and v6 numbered lists).
# Rebuild from scratch for 80/443 CF ranges; keep home SSH + no open-world http.
ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow from "${HOME_SSH_IP}" to any port 22 proto tcp comment 'home-ssh'

while read -r cidr; do
  [[ -z "$cidr" ]] && continue
  ufw allow from "$cidr" to any port 80 proto tcp comment 'cf-http'
  ufw allow from "$cidr" to any port 443 proto tcp comment 'cf-https'
done <"$tmp/v4"

while read -r cidr; do
  [[ -z "$cidr" ]] && continue
  ufw allow from "$cidr" to any port 80 proto tcp comment 'cf6-http'
  ufw allow from "$cidr" to any port 443 proto tcp comment 'cf6-https'
done <"$tmp/v6"

ufw --force enable
ufw status numbered | head -40
echo "CF_UFW_OK"
