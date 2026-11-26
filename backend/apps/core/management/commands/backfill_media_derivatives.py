"""Generate WebP cover derivatives for library images missing variant keys."""

from __future__ import annotations

from django.core.management.base import BaseCommand

from apps.core.media_derivatives import COVER_VARIANT_WIDTHS, ensure_media_derivatives
from apps.core.models import MediaAsset, MediaKind


class Command(BaseCommand):
    help = "Backfill _w96/_w192/_w384/_w1080.webp derivatives for store library images."

    def add_arguments(self, parser):
        parser.add_argument("--limit", type=int, default=200)
        parser.add_argument("--store-id", type=int, default=None)
        parser.add_argument("--force", action="store_true")
        parser.add_argument("--dry-run", action="store_true")

    def handle(self, *args, **options):
        limit = max(1, int(options["limit"] or 200))
        store_id = options.get("store_id")
        force = bool(options.get("force"))
        dry_run = bool(options.get("dry_run"))

        qs = MediaAsset.objects.filter(kind=MediaKind.IMAGE).exclude(file="").order_by("-updated_at")
        if store_id:
            qs = qs.filter(store_id=store_id)

        processed = 0
        updated = 0
        for asset in qs.iterator(chunk_size=50):
            if processed >= limit:
                break
            keys = asset.derivative_keys if isinstance(asset.derivative_keys, dict) else {}
            missing = [w for w in COVER_VARIANT_WIDTHS if str(w) not in keys]
            if not force and not missing:
                continue
            processed += 1
            if dry_run:
                self.stdout.write(f"would build id={asset.pk} missing={missing or 'all'}")
                updated += 1
                continue
            before = dict(keys)
            ensure_media_derivatives(asset, force=force)
            asset.refresh_from_db(fields=["derivative_keys"])
            after = asset.derivative_keys if isinstance(asset.derivative_keys, dict) else {}
            if after != before:
                updated += 1
                self.stdout.write(f"built id={asset.pk} widths={list(after.keys())}")

        self.stdout.write(self.style.SUCCESS(f"processed={processed} updated={updated} dry_run={dry_run}"))