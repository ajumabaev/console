from __future__ import annotations

import os
from pathlib import Path
from urllib.parse import urlparse

_HOST_ENV_PATHS = (
    Path("/var/lib/console/host.env"),
    Path("/run/secrets/console.env"),
    Path("/var/lib/storebox/host.env"),
    Path("/run/secrets/storebox.env"),
    Path("/app/.env"),
    Path(__file__).resolve().parents[2] / ".env",
)


def _fill_empty_from_env_files() -> None:
    """Load keys that are missing/empty in os.environ from a mounted or repo .env."""
    for path in _HOST_ENV_PATHS:
        if not path.is_file():
            continue
        try:
            text = path.read_bytes().decode("utf-8-sig")
        except OSError:
            continue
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
            val = line[eq + 1 :].strip()
            if len(val) >= 2 and val[0] == val[-1] and val[0] in {'"', "'"}:
                val = val[1:-1]
            if not key or not val.strip():
                continue
            current = os.environ.get(key)
            if current is None or not str(current).strip():
                os.environ[key] = val


_fill_empty_from_env_files()


def env(key: str, default: str = "") -> str:
    raw = os.environ.get(key, default)
    if raw is None:
        return ""
    value = str(raw).strip()
    if len(value) >= 2 and value[0] == value[-1] and value[0] in {'"', "'"}:
        value = value[1:-1].strip()
    return value


def environment_name() -> str:
    value = env("ENVIRONMENT", "development").lower()
    return value if value in {"development", "production"} else "development"


def is_production() -> bool:
    return environment_name() == "production"


def debug_enabled() -> bool:
    return not is_production()


def public_origin() -> str:
    return env("PUBLIC_ORIGIN", "http://127.0.0.1").rstrip("/")


def webhook_base_url() -> str:
    explicit = env("WEBHOOK_BASE_URL").rstrip("/")
    return explicit or public_origin()


def storefront_base_domain() -> str:
    return env("STOREFRONT_BASE_DOMAIN").lstrip(".").lower()


def allowed_hosts() -> list[str]:
    host = urlparse(public_origin()).hostname or "127.0.0.1"
    hosts = ["127.0.0.1", "localhost", "backend", host]
    webhook_host = urlparse(webhook_base_url()).hostname
    if webhook_host:
        hosts.append(webhook_host)
    sf_domain = storefront_base_domain()
    if sf_domain:
        hosts.append(sf_domain)
        hosts.append(f".{sf_domain}")
    hosts.append("console-api")  # StarPay admin calls over admin_net
    extra = env("ALLOWED_HOSTS_EXTRA", "")
    if extra:
        hosts.extend(part.strip() for part in extra.split(",") if part.strip())
    if not is_production():
        hosts.extend([".trycloudflare.com", ".ngrok-free.app", ".ngrok.io", ".loca.lt"])
    return list(dict.fromkeys(hosts))


def csrf_trusted_origins() -> list[str]:
    origin = public_origin()
    parsed = urlparse(origin)
    hosts: set[str] = set()
    hostname = parsed.hostname
    if not hostname:
        return sorted(hosts)

    hosts.add(origin)
    hosts.add(f"https://{hostname}")
    if not is_production():
        hosts.add(f"http://{hostname}")

    if parsed.port and parsed.port not in (80, 443):
        hosts.add(f"{parsed.scheme}://{hostname}:{parsed.port}")
        hosts.add(f"https://{hostname}:{parsed.port}")
        if not is_production():
            hosts.add(f"http://{hostname}:{parsed.port}")

    if hostname == "127.0.0.1":
        hosts.add(origin.replace("127.0.0.1", "localhost"))
        hosts.add("https://localhost")
        if not is_production():
            hosts.add("http://localhost")
            hosts.add("http://localhost:3000")
            hosts.add("http://127.0.0.1:3000")
    elif hostname == "localhost":
        hosts.add(origin.replace("localhost", "127.0.0.1"))
        hosts.add("https://127.0.0.1")
        if not is_production():
            hosts.add("http://127.0.0.1")
            hosts.add("http://localhost:3000")
            hosts.add("http://127.0.0.1:3000")

    return sorted(hosts)


def redis_url() -> str:
    explicit = env("REDIS_URL")
    if explicit:
        return explicit
    password = env("REDIS_PASSWORD")
    if password:
        return f"redis://:{password}@redis:6379/0"
    return "redis://redis:6379/0"


def database_settings() -> dict:
    try:
        conn_max_age = int(env("DJANGO_CONN_MAX_AGE", "60") or "60")
    except ValueError:
        conn_max_age = 60
    return {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": env("POSTGRES_DB", "storebox"),
        "USER": env("POSTGRES_USER", "storebox"),
        "PASSWORD": env("POSTGRES_PASSWORD", "storebox"),
        "HOST": env("POSTGRES_HOST", "db"),
        "PORT": env("POSTGRES_PORT", "5432"),
        "CONN_MAX_AGE": max(0, conn_max_age),
        "CONN_HEALTH_CHECKS": True,
        "OPTIONS": {
            "connect_timeout": 5,
        },
    }


TIME_ZONE = "UTC"
SUPPORTED_LOCALES = ("en", "ru", "uz")
