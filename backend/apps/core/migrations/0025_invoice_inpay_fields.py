from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0024_store_delivery_settings"),
    ]

    operations = [
        migrations.AddField(
            model_name="invoice",
            name="payment_method",
            field=models.CharField(blank=True, default="", max_length=16),
        ),
        migrations.AddField(
            model_name="invoice",
            name="provider_ref",
            field=models.CharField(blank=True, db_index=True, default="", max_length=128),
        ),
        migrations.AddField(
            model_name="invoice",
            name="paid_at",
            field=models.DateTimeField(blank=True, db_index=True, null=True),
        ),
    ]
