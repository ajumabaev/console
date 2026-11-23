from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0031_order_delivery_address_meta"),
    ]

    operations = [
        migrations.AddField(
            model_name="store",
            name="notify_telegram_id",
            field=models.BigIntegerField(blank=True, db_index=True, null=True),
        ),
    ]