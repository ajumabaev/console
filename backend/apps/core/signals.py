"""App signals — demo seed after migrate in non-production."""

from __future__ import annotations

import logging

from django.conf import settings

logger = logging.getLogger(__name__)


def on_post_migrate(sender, **kwargs) -> None:
    if getattr(settings, "ENVIRONMENT", "development") == "production":
        return
    if not getattr(settings, "DEBUG", True):
        return
    try:
        from .seed_demo import seed_first_store_if_empty

        seed_first_store_if_empty()
    except Exception:
        logger.warning("seed_demo_post_migrate_failed", exc_info=True)
