#!/usr/bin/env bash
set -euo pipefail
python3 - <<'PY'
import hashlib, subprocess

def run(args):
    return subprocess.check_output(args, text=True).strip()

def digest(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()[:12] if value else "empty"

def env_len(container, name):
    try:
        raw = run(["docker", "exec", container, "printenv", name])
    except subprocess.CalledProcessError:
        return "unset", 0
    return digest(raw), len(raw)

def file_info(container, path):
    script = (
        "python -c \"from pathlib import Path; p=Path('%s'); "
        "print('missing' if not p.exists() else p.read_text(encoding='utf-8').strip())\""
        % path
    )
    try:
        raw = run(["docker", "exec", container, "sh", "-c", script])
    except subprocess.CalledProcessError:
        return "missing", 0
    if raw == "missing":
        return "missing", 0
    return digest(raw), len(raw)

pairs = [
    ("starpay OPS_INTERNAL_TOKEN", *env_len("starpay-backend-1", "OPS_INTERNAL_TOKEN")),
    ("starpay INTERNAL_SERVICE_TOKEN", *env_len("starpay-backend-1", "INTERNAL_SERVICE_TOKEN")),
    ("starpay file", *file_info("starpay-backend-1", "/app/ops_internal_token")),
    ("console STARPAY_OPS_TOKEN", *env_len("storebox-backend-1", "STARPAY_OPS_TOKEN")),
]
for name, digest_value, length in pairs:
    print(f"{name}: hash={digest_value} len={length}")
PY
