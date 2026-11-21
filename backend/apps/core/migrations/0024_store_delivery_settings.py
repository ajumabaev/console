from decimal import Decimal

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0023_storebot_token_fingerprint"),
    ]

    operations = [
        migrations.AddField(
            model_name="store",
            name="delivery_free",
            field=models.BooleanField(default=True),
        ),
        migrations.AddField(
            model_name="store",
            name="delivery_price",
            field=models.DecimalField(decimal_places=2, default=Decimal("0"), max_digits=18),
        ),
    ]
