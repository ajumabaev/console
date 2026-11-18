import uuid

from django.db import migrations, models


def backfill_store_public_id(apps, schema_editor):
    Store = apps.get_model("core", "Store")
    for store in Store.objects.filter(public_id__isnull=True).iterator():
        store.public_id = uuid.uuid4()
        store.save(update_fields=["public_id"])


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0006_bot_usage_broadcasts"),
    ]

    operations = [
        migrations.AddField(
            model_name="store",
            name="public_id",
            field=models.UUIDField(db_index=True, editable=False, null=True),
        ),
        migrations.RunPython(backfill_store_public_id, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="store",
            name="public_id",
            field=models.UUIDField(db_index=True, default=uuid.uuid4, editable=False, unique=True),
        ),
        migrations.AddField(
            model_name="storebot",
            name="webhook_secret",
            field=models.CharField(blank=True, default="", max_length=64),
        ),
    ]
