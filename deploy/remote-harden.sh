#!/bin/bash
set -euo pipefail

echo "[1/8] sshd harden"
mkdir -p /etc/ssh/sshd_config.d
cat >/etc/ssh/sshd_config.d/99-hardening.conf <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
ChallengeResponseAuthentication no
PermitRootLogin prohibit-password
PubkeyAuthentication yes
AuthenticationMethods publickey
AllowUsers root
X11Forwarding no
PermitEmptyPasswords no
MaxAuthTries 3
ClientAliveInterval 300
ClientAliveCountMax 2
EOF
# Ensure main config doesn't override
sed -i 's/^#\?PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config || true
sed -i 's/^#\?KbdInteractiveAuthentication.*/KbdInteractiveAuthentication no/' /etc/ssh/sshd_config || true
sed -i 's/^#\?PermitRootLogin.*/PermitRootLogin prohibit-password/' /etc/ssh/sshd_config || true
sshd -t
systemctl reload ssh || systemctl reload sshd
echo "sshd reloaded"

echo "[2/8] packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ca-certificates curl gnupg ufw fail2ban unattended-upgrades apt-transport-https software-properties-common

echo "[3/8] docker"
if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  . /etc/os-release
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
    >/etc/apt/sources.list.d/docker.list
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
systemctl enable --now docker
docker --version
docker compose version

echo "[4/8] fail2ban"
cat >/etc/fail2ban/jail.d/sshd.local <<'EOF'
[sshd]
enabled = true
port = ssh
filter = sshd
logpath = /var/log/auth.log
maxretry = 4
findtime = 10m
bantime = 1h
backend = systemd
EOF
systemctl enable --now fail2ban
fail2ban-client status sshd || true

echo "[5/8] ufw base (SSH home IP first)"
ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow from 185.213.230.29/32 to any port 22 proto tcp comment 'home-ssh'
# Temporarily allow HTTP/HTTPS from anywhere until Cloudflare ranges applied
ufw allow 80/tcp comment 'http-temp'
ufw allow 443/tcp comment 'https-temp'
ufw --force enable
ufw status numbered

echo "[6/8] dirs + web-proxy network"
mkdir -p /opt/caddy-proxy/sites /opt/caddy-proxy/scripts /opt/apps /opt/actions-runner
docker network inspect web-proxy >/dev/null 2>&1 || docker network create web-proxy

echo "[7/8] rotate root password"
NEW_PASS=$(openssl rand -base64 24 | tr -d '/+=' | head -c 28)
echo "root:${NEW_PASS}" | chpasswd
# Write once to root-only file for operator recovery via console; remove after noted
umask 077
printf '%s\n' "${NEW_PASS}" >/root/.console-password-once
chmod 600 /root/.console-password-once
echo "NEW_ROOT_PASSWORD_FILE=/root/.console-password-once"

echo "[8/8] unattended upgrades"
dpkg-reconfigure -f noninteractive unattended-upgrades || true

echo HARDEN_OK
