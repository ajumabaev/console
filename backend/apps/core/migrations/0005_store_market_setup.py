from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0004_phase6_billing_notifications"),
    ]

    operations = [
        migrations.AddField(
            model_name="store",
            name="notify_telegram",
            field=models.CharField(blank=True, default="", max_length=64),
        ),
        migrations.AddField(
            model_name="store",
            name="setup_completed",
            field=models.BooleanField(db_index=True, default=False),
        ),
    ]
