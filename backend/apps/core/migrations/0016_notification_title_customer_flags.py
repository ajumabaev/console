from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0015_customersession_started_idx"),
    ]

    operations = [
        migrations.AddField(
            model_name="notification",
            name="title_key",
            field=models.CharField(blank=True, default="", max_length=64),
        ),
        migrations.AddField(
            model_name="notification",
            name="title_params",
            field=models.JSONField(blank=True, default=dict),
        ),
        migrations.AddField(
            model_name="storecustomer",
            name="is_blocked",
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name="storecustomer",
            name="is_frozen",
            field=models.BooleanField(default=False),
        ),
    ]
