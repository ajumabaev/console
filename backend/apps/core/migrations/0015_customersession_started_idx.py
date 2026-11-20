from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0014_customer_session"),
    ]

    operations = [
        migrations.AddIndex(
            model_name="customersession",
            index=models.Index(
                fields=["store", "customer", "-started_at"],
                name="core_csess_started_idx",
            ),
        ),
    ]
