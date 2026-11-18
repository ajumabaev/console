from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0008_category_store_name_ci_uniq"),
    ]

    operations = [
        migrations.AddField(
            model_name="storebot",
            name="webhook_ok",
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name="storebot",
            name="profile_ok",
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name="storebot",
            name="last_sync_error_code",
            field=models.CharField(blank=True, default="", max_length=64),
        ),
        migrations.AddField(
            model_name="storebot",
            name="last_sync_error_detail",
            field=models.TextField(blank=True, default=""),
        ),
        migrations.AddField(
            model_name="storebot",
            name="last_synced_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
