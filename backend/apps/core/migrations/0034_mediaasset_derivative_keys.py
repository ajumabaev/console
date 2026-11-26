from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0033_storecustomer_phone_verified"),
    ]

    operations = [
        migrations.AddField(
            model_name="mediaasset",
            name="derivative_keys",
            field=models.JSONField(blank=True, default=dict),
        ),
    ]