from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0030_order_delivery_cost_unknown"),
    ]

    operations = [
        migrations.AddField(
            model_name="order",
            name="delivery_address_meta",
            field=models.JSONField(blank=True, default=dict),
        ),
    ]