"""Telegram Mini App button labels — no webhook/bot_services imports (avoid cycles)."""

from __future__ import annotations

from .models import Store, StoreMembership

WEBAPP_CTA: dict[str, str] = {
    "en": "Open",
    "ru": "Открыть",
    "uz": "Ochish",
}

_SUPPORTED = frozenset(WEBAPP_CTA)


def _normalize_locale(locale: str | None) -> str:
    if locale in _SUPPORTED:
        return locale
    return "en"


def resolve_store_locale(store: Store) -> str:
    owner = (
        StoreMembership.objects.filter(
            store_id=store.id,
            role=StoreMembership.Role.OWNER,
            is_active=True,
        )
        .select_related("user")
        .order_by("id")
        .first()
    )
    if owner is not None:
        return _normalize_locale(getattr(owner.user, "locale", None))
    return "en"


def webapp_cta_for_store(store: Store) -> str:
    """Menu / welcome inline label for the storefront Mini App."""
    locale = resolve_store_locale(store)
    return (WEBAPP_CTA.get(locale) or WEBAPP_CTA["en"])[:64]