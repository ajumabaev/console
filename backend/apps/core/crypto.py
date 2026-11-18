"""Encryption at rest for bot tokens (Fernet / SECRET_KEY-derived)."""

from __future__ import annotations

import base64
import hashlib
import logging

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

logger = logging.getLogger(__name__)


def _derive_fernet_key(raw: str) -> bytes:
    material = raw.encode("utf-8")
    if len(raw) == 44:
        try:
            Fernet(material)
            return material
        except Exception:
            pass
    return base64.urlsafe_b64encode(hashlib.sha256(material).digest())


def _fernet() -> Fernet:
    raw = (getattr(settings, "FERNET_KEY", "") or "").strip()
    if not raw:
        secret = (getattr(settings, "SECRET_KEY", "") or "").strip()
        if secret:
            raw = secret
        elif getattr(settings, "DEBUG", True):
            raw = "storebox-dev-fernet-fallback"
            logger.warning("FERNET_KEY/SECRET_KEY weak — using dev fallback key")
        else:
            raise ImproperlyConfigured("FERNET_KEY or SECRET_KEY is required in production")
    return Fernet(_derive_fernet_key(raw))


def encrypt_text(value: str) -> str:
    if not value:
        return ""
    return _fernet().encrypt(value.encode("utf-8")).decode("utf-8")


def decrypt_text(value: str) -> str:
    if not value:
        return ""
    try:
        return _fernet().decrypt(value.encode("utf-8")).decode("utf-8")
    except InvalidToken:
        logger.warning("decrypt_failed_invalid_token")
        return ""
