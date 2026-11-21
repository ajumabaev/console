"""Stable public refs: `{prefix}-{seq:04d}` (e.g. 12394930-0015), never SB- / timestamp.

Uniqueness: UniqueConstraint(store, number|reference) + store-row lock when allocating.
Prefix embeds store.id so the display string is unique across stores too.
"""

from __future__ import annotations

import re
from typing import Iterable

from django.db import transaction

from .models import Invoice, Order, Store

_PUBLIC_REF = re.compile(r"^(\d+)-(\d+)$")


def public_ref_prefix(store: Store) -> str:
    """
    Stable numeric prefix unique per store.
    `store.id * 1e8 + salt(public_id)` → looks like 12394930, never collides across stores.
    """
    salt = int(store.public_id.hex[:8], 16) % 100_000_000
    return str(int(store.id) * 100_000_000 + salt)


def format_public_ref(prefix: str | int, seq: int) -> str:
    seq_i = int(seq)
    if seq_i < 10_000:
        return f"{int(prefix)}-{seq_i:04d}"
    return f"{int(prefix)}-{seq_i}"


def parse_public_ref_seq(value: str, *, prefix: str) -> int | None:
    match = _PUBLIC_REF.match((value or "").strip())
    if not match:
        return None
    if match.group(1) != str(prefix):
        return None
    return int(match.group(2))


def _max_seq(values: Iterable[str], *, prefix: str) -> int:
    max_seq = 0
    for raw in values:
        seq = parse_public_ref_seq(raw or "", prefix=prefix)
        if seq is not None:
            max_seq = max(max_seq, seq)
    return max_seq


def _allocate_seq(store: Store, *, kind: str) -> str:
    """Serialize allocation with store row lock (must run inside atomic())."""
    Store.objects.select_for_update().filter(pk=store.pk).get()
    prefix = public_ref_prefix(store)
    if kind == "order":
        values = Order.objects.filter(store_id=store.id).values_list("number", flat=True)
        total = Order.objects.filter(store_id=store.id).count()
    else:
        values = Invoice.objects.filter(store_id=store.id).values_list("reference", flat=True)
        total = Invoice.objects.filter(store_id=store.id).count()
    seq = max(_max_seq(values, prefix=prefix), total) + 1
    return format_public_ref(prefix, seq)


def _with_store_lock(store: Store, kind: str) -> str:
    if transaction.get_connection().in_atomic_block:
        return _allocate_seq(store, kind=kind)
    with transaction.atomic():
        return _allocate_seq(store, kind=kind)


def next_order_number(store: Store) -> str:
    """Next store-scoped order number: `{prefix}-{seq:04d}` (unique per store)."""
    return _with_store_lock(store, "order")


def next_invoice_reference(store: Store) -> str:
    """Next store-scoped invoice reference: `{prefix}-{seq:04d}` (unique per store)."""
    return _with_store_lock(store, "invoice")


def normalize_legacy_order_numbers(store: Store) -> None:
    """Rewrite SB-* / non-matching numbers to `{prefix}-{seq:04d}` (oldest → 0001)."""
    prefix = public_ref_prefix(store)
    rows = list(Order.objects.filter(store_id=store.id).order_by("id"))
    if not rows:
        return
    needs = any(parse_public_ref_seq(row.number or "", prefix=prefix) is None for row in rows)
    if not needs:
        return
    # Two-phase to avoid unique collisions while rewriting.
    temp_updates: list[Order] = []
    for idx, row in enumerate(rows, start=1):
        temp = f"__tmp__{row.id}"
        if (row.number or "").strip() != temp:
            row.number = temp
            temp_updates.append(row)
    if temp_updates:
        Order.objects.bulk_update(temp_updates, ["number"])
    final_updates: list[Order] = []
    for idx, row in enumerate(rows, start=1):
        desired = format_public_ref(prefix, idx)
        row.number = desired
        final_updates.append(row)
    if final_updates:
        Order.objects.bulk_update(final_updates, ["number"])


def normalize_legacy_invoice_references(store: Store) -> None:
    """Rewrite SB-* / timestamp refs to `{prefix}-{seq:04d}`."""
    prefix = public_ref_prefix(store)
    rows = list(Invoice.objects.filter(store_id=store.id).order_by("id"))
    if not rows:
        return
    needs = any(parse_public_ref_seq(row.reference or "", prefix=prefix) is None for row in rows)
    if not needs:
        return
    temp_updates: list[Invoice] = []
    for row in rows:
        temp = f"__tmp__{row.id}"
        if (row.reference or "").strip() != temp:
            row.reference = temp
            temp_updates.append(row)
    if temp_updates:
        Invoice.objects.bulk_update(temp_updates, ["reference"])
    final_updates: list[Invoice] = []
    for idx, row in enumerate(rows, start=1):
        row.reference = format_public_ref(prefix, idx)
        final_updates.append(row)
    if final_updates:
        Invoice.objects.bulk_update(final_updates, ["reference"])
