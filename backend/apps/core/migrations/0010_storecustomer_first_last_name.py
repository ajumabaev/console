from django.db import migrations, models


def backfill_names(apps, schema_editor):
    StoreCustomer = apps.get_model("core", "StoreCustomer")
    for customer in StoreCustomer.objects.all().iterator(chunk_size=500):
        name = (customer.display_name or "").strip()
        parts = name.split(None, 1)
        first = (parts[0] if parts else "")[:128]
        last = (parts[1] if len(parts) > 1 else "")[:128]
        StoreCustomer.objects.filter(pk=customer.pk).update(first_name=first, last_name=last)


def noop_reverse(apps, schema_editor):
    pass


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0009_storebot_telegram_health"),
    ]

    operations = [
        migrations.AddField(
            model_name="storecustomer",
            name="first_name",
            field=models.CharField(blank=True, default="", max_length=128),
        ),
        migrations.AddField(
            model_name="storecustomer",
            name="last_name",
            field=models.CharField(blank=True, default="", max_length=128),
        ),
        migrations.RunPython(backfill_names, noop_reverse),
    ]
