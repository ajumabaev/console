#!/bin/sh
set -eu
apk add --no-cache openssh-client sshpass >/dev/null
mkdir -p ~/.ssh
chmod 700 ~/.ssh
export SSHPASS="${VPS_PASS}"

# Install pubkey via remote shell; escape single quotes for remote.
REMOTE_KEY=$(printf '%s' "${PUBKEY}" | sed "s/'/'\\\\''/g")

sshpass -e ssh \
  -o StrictHostKeyChecking=accept-new \
  -o PreferredAuthentications=password \
  -o PubkeyAuthentication=no \
  "root@${VPS_HOST}" \
  "mkdir -p ~/.ssh && chmod 700 ~/.ssh && touch ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys && grep -qxF '${REMOTE_KEY}' ~/.ssh/authorized_keys || echo '${REMOTE_KEY}' >> ~/.ssh/authorized_keys && echo KEY_INSTALLED && wc -l < ~/.ssh/authorized_keys"
