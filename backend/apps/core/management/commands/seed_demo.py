from django.core.management.base import BaseCommand

from apps.core.seed_demo import (
    ensure_customer_tracking_demo,
    ensure_demo_billing_and_notifications,
    seed_first_store_if_empty,
    seed_store_demo,
)
from apps.core.models import Store


class Command(BaseCommand):
    help = "Seed sample catalog/orders for the first store (or --store-id) if empty."

    def add_arguments(self, parser):
        parser.add_argument("--store-id", type=int, default=None)

    def handle(self, *args, **options):
        store_id = options.get("store_id")
        if store_id is not None:
            store = Store.objects.filter(pk=store_id).first()
            if store is None:
                self.stderr.write(self.style.ERROR(f"Store {store_id} not found"))
                return
            created = seed_store_demo(store)
            if not created:
                ensure_customer_tracking_demo(store)
                ensure_demo_billing_and_notifications(store)
        else:
            created = seed_first_store_if_empty()
        if created:
            self.stdout.write(self.style.SUCCESS("Demo data created"))
        else:
            self.stdout.write(
                "Skipped catalog seed (already has products/orders); tracking/billing ensured"
            )
