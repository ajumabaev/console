from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0029_user_timezone_default_utc"),
    ]

    operations = [
        migrations.AddField(
            model_name="order",
            name="delivery_cost_unknown",
            field=models.BooleanField(default=False),
        ),
    ]