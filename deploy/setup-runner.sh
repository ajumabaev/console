#!/bin/bash
# Install GitHub Actions runner as non-root user `actions`.
set -euo pipefail
TOKEN="${1:?registration token required}"
RUNNER_DIR=/opt/actions-runner-console
USER_NAME=actions

if ! id "$USER_NAME" >/dev/null 2>&1; then
  useradd --system --create-home --home-dir /home/actions --shell /bin/bash "$USER_NAME"
fi
usermod -aG docker "$USER_NAME" || true

mkdir -p "$RUNNER_DIR"
if [[ ! -f "$RUNNER_DIR/config.sh" ]]; then
  curl -fsSL -o /tmp/actions-runner-linux-x64-2.329.0.tar.gz \
    https://github.com/actions/runner/releases/download/v2.329.0/actions-runner-linux-x64-2.329.0.tar.gz
  tar xzf /tmp/actions-runner-linux-x64-2.329.0.tar.gz -C "$RUNNER_DIR"
  rm -f /tmp/actions-runner-linux-x64-2.329.0.tar.gz
fi
chown -R "$USER_NAME:$USER_NAME" "$RUNNER_DIR"

if [[ -f "$RUNNER_DIR/.runner" ]]; then
  su -s /bin/bash "$USER_NAME" -c "cd '$RUNNER_DIR' && ./svc.sh stop" || true
  # remove may need a remove token; ignore failures and replace
  su -s /bin/bash "$USER_NAME" -c "cd '$RUNNER_DIR' && ./config.sh remove --token '$TOKEN'" || true
fi

su -s /bin/bash "$USER_NAME" -c "cd '$RUNNER_DIR' && ./config.sh --url https://github.com/ajumabaev/console --token '$TOKEN' --name console-vps --labels vps --work _work --unattended --replace"

# Install service as root, run as actions user
cd "$RUNNER_DIR"
./svc.sh install "$USER_NAME"
./svc.sh start
./svc.sh status
echo RUNNER_OK
