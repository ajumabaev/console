#!/usr/bin/env python3
"""Fill empty process env from the mounted host .env, then exec the real command.

Compose interpolation can inject KEY="" which overrides env_file.
This file is copied into the backend image at /app/scripts/inject_host_env.py.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

_ENV_PATHS = (
    Path("/var/lib/console/host.env"),
    Path("/run/secrets/console.env"),
    Path("/var/lib/storebox/host.env"),
    Path("/run/secrets/storebox.env"),
    Path("/app/.env"),
)


def _parse_env(path: Path) -> dict[str, str]:
    text = path.read_bytes().decode("utf-8-sig")
    out: dict[str, str] = {}
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[7:].strip()
        eq = line.find("=")
        if eq <= 0:
            continue
        key = line[:eq].strip()
        if not key:
            continue
        val = line[eq + 1 :].strip()
        if len(val) >= 2 and val[0] == val[-1] and val[0] in {'"', "'"}:
            val = val[1:-1]
        out[key] = val
    return out


def fill_empty_from_host_env() -> None:
    for path in _ENV_PATHS:
        if not path.is_file():
            continue
        try:
            parsed = _parse_env(path)
        except OSError:
            continue
        for key, val in parsed.items():
            if not str(val).strip():
                continue
            current = os.environ.get(key)
            if current is None or not str(current).strip():
                os.environ[key] = val


def main() -> None:
    fill_empty_from_host_env()
    if len(sys.argv) < 2:
        sys.exit("usage: inject_host_env.py <command> [args...]")
    os.execvp(sys.argv[1], sys.argv[1:])


if __name__ == "__main__":
    main()
