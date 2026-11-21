"""Production boot guards — refuse weak/default secrets and misconfig."""

from __future__ import annotations

import logging
import os

from django.core.exceptions import ImproperlyConfigured

logger = logging.getLogger(__name__)

_WEAK_SECRETS = frozenset(
    {
        "",
        "change-me",
        "change-me-django-secret",
        "change-me-internal-token",
        "unsafe-dev-secret-only-for-local",
        "storebox",
        "secret",
        "password",
    }
)


def _is_weak(value: str) -> bool:
    cleaned = (value or "").strip()
    if not cleaned:
        return True
    if cleaned.lower() in _WEAK_SECRETS:
        return True
    if cleaned.lower().startswith("change-me"):
        return True
    return len(cleaned) < 16


def validate_production_settings() -> None:
    from django.conf import settings

    from .payment_methods import inpay_configured, resolve_inpay_webhook_secret

    if getattr(settings, "ENVIRONMENT", "") != "production":
        return

    secret = (getattr(settings, "SECRET_KEY", "") or "").strip()
    if _is_weak(secret):
        raise ImproperlyConfigured(
            "SECRET_KEY is weak or default — set a strong unique secret in production"
        )

    fernet = (getattr(settings, "FERNET_KEY", "") or "").strip()
    if not fernet:
        raise ImproperlyConfigured(
            "FERNET_KEY is required in production (do not rely on SECRET_KEY fallback)"
        )
    if fernet == secret:
        raise ImproperlyConfigured(
            "FERNET_KEY must differ from SECRET_KEY in production"
        )

    pg_pass = (os.environ.get("POSTGRES_PASSWORD") or "").strip()
    if _is_weak(pg_pass) or pg_pass == "storebox":
        raise ImproperlyConfigured(
            "POSTGRES_PASSWORD is weak or default — refuse to boot in production"
        )

    redis_pass = (os.environ.get("REDIS_PASSWORD") or "").strip()
    if _is_weak(redis_pass) or redis_pass == "storebox":
        raise ImproperlyConfigured(
            "REDIS_PASSWORD is weak or default — refuse to boot in production"
        )

    design = (os.environ.get("NEXT_PUBLIC_DESIGN_MODE") or "").strip()
    if design == "1":
        raise ImproperlyConfigured(
            "NEXT_PUBLIC_DESIGN_MODE=1 is forbidden in production"
        )

    if inpay_configured() and not resolve_inpay_webhook_secret():
        raise ImproperlyConfigured(
            "INPAY_WEBHOOK_SECRET is required when InPay is configured in production"
        )

    logger.info("production_guards_ok")
