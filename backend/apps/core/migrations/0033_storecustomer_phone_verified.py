from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0032_store_notify_telegram_id"),
    ]

    operations = [
        migrations.AddField(
            model_name="storecustomer",
            name="phone_verified",
            field=models.BooleanField(default=False),
        ),
        migrations.RunSQL(
            sql='UPDATE core_storecustomer SET phone_verified = CASE WHEN phone <> \'\' THEN TRUE ELSE FALSE END;',
            reverse_sql=migrations.RunSQL.noop,
        ),
    ]