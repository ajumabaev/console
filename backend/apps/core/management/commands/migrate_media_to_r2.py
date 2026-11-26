"""Upload local MEDIA_ROOT objects to R2 (public library + private receipts)."""

from __future__ import annotations

from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand

from apps.core.models import MediaAsset, StorefrontPayment
from config.storage_backends import (
    PrivateR2Storage,
    PublicR2Storage,
    _local_media_storage,
    remember_public_object,
)


class Command(BaseCommand):
    help = "Gradual migration: copy local files to R2 public/private buckets."

    def add_arguments(self, parser):
        parser.add_argument("--limit", type=int, default=200, help="Max assets per run")
        parser.add_argument(
            "--delete-local",
            action="store_true",
            help="Remove local copy after successful upload",
        )
        parser.add_argument(
            "--receipts",
            action="store_true",
            help="Also migrate storefront payment receipt images",
        )
        parser.add_argument("--dry-run", action="store_true")

    def handle(self, *args, **options):
        if not getattr(settings, "USE_R2_MEDIA", False):
            self.stderr.write("USE_R2_MEDIA is off — set R2 env vars first.")
            return

        limit = max(1, int(options["limit"] or 200))
        dry_run = bool(options["dry_run"])
        delete_local = bool(options["delete_local"])
        migrate_receipts = bool(options["receipts"])

        public = PublicR2Storage()
        private = PrivateR2Storage()
        local = _local_media_storage()

        uploaded = 0
        skipped = 0
        errors = 0

        qs = (
            MediaAsset.objects.exclude(file="")
            .exclude(file__isnull=True)
            .order_by("created_at")[:limit]
        )
        for asset in qs.iterator():
            name = (asset.file.name or "").strip()
            if not name:
                skipped += 1
                continue
            if public.exists(name):
                skipped += 1
                if delete_local and local.exists(name) and not dry_run:
                    local.delete(name)
                continue
            if not local.exists(name):
                skipped += 1
                continue
            try:
                if dry_run:
                    self.stdout.write(f"would upload library:{name}")
                    uploaded += 1
                    continue
                with local.open(name, "rb") as handle:
                    public.save(name, ContentFile(handle.read()))
                remember_public_object(name, True)
                uploaded += 1
                if delete_local:
                    local.delete(name)
            except Exception as exc:  # noqa: BLE001
                errors += 1
                self.stderr.write(f"library {name}: {exc}")

        receipt_uploaded = 0
        if migrate_receipts:
            payments = (
                StorefrontPayment.objects.filter(metadata__has_key="receipt_path")
                .order_by("id")[:limit]
            )
            for payment in payments.iterator():
                meta = payment.metadata if isinstance(payment.metadata, dict) else {}
                name = str(meta.get("receipt_path") or "").strip()
                if not name or private.exists(name):
                    continue
                if not local.exists(name):
                    continue
                try:
                    if dry_run:
                        self.stdout.write(f"would upload receipt:{name}")
                        receipt_uploaded += 1
                        continue
                    with local.open(name, "rb") as handle:
                        private.save(name, ContentFile(handle.read()))
                    receipt_uploaded += 1
                    if delete_local:
                        local.delete(name)
                except Exception as exc:  # noqa: BLE001
                    errors += 1
                    self.stderr.write(f"receipt {name}: {exc}")

        media_root = Path(settings.MEDIA_ROOT)
        leftover = sum(1 for p in media_root.rglob("*") if p.is_file()) if media_root.is_dir() else 0

        self.stdout.write(
            f"library uploaded={uploaded} skipped={skipped} receipts={receipt_uploaded} "
            f"errors={errors} local_files_remaining≈{leftover} dry_run={dry_run}"
        )