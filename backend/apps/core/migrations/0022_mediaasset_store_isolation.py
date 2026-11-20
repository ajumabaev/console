# Store-scoped MediaAsset — block cross-tenant media IDOR / dedupe.

from django.db import migrations, models
import django.db.models.deletion


def backfill_media_store(apps, schema_editor):
    MediaAsset = apps.get_model("core", "MediaAsset")
    Product = apps.get_model("core", "Product")
    # Bind covers to their product store. If a global-deduped asset was shared
    # across tenants, detach the foreign cover rather than leak ownership.
    for product in Product.objects.exclude(cover_id=None).only("id", "store_id", "cover_id"):
        asset = MediaAsset.objects.filter(pk=product.cover_id).first()
        if asset is None:
            continue
        if asset.store_id is None:
            MediaAsset.objects.filter(pk=asset.pk).update(store_id=product.store_id)
        elif asset.store_id != product.store_id:
            Product.objects.filter(pk=product.pk).update(cover_id=None)


def noop_reverse(apps, schema_editor):
    pass


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0021_user_photo_media"),
    ]

    operations = [
        migrations.AddField(
            model_name="mediaasset",
            name="store",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="media_assets",
                to="core.store",
            ),
        ),
        migrations.RunPython(backfill_media_store, noop_reverse),
        migrations.RemoveConstraint(
            model_name="mediaasset",
            name="core_mediaasset_unique_sha256",
        ),
        migrations.AddConstraint(
            model_name="mediaasset",
            constraint=models.UniqueConstraint(
                condition=(~models.Q(sha256="") & models.Q(store__isnull=False)),
                fields=("store", "sha256"),
                name="core_mediaasset_unique_store_sha256",
            ),
        ),
    ]
