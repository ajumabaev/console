from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("core", "0036_ops_shared_state")]

    operations = [
        migrations.AddField("user", "session_version", models.PositiveIntegerField(default=0)),
    ]
