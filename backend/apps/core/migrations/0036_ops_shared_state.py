from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0035_ops_role_auditlog"),
    ]

    operations = [
        migrations.CreateModel(
            name="OpsSharedState",
            fields=[
                ("id", models.PositiveSmallIntegerField(default=1, primary_key=True, serialize=False)),
                ("accounts", models.JSONField(blank=True, default=list)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
        ),
    ]
