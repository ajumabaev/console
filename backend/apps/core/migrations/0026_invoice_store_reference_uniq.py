from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0025_invoice_inpay_fields"),
    ]

    operations = [
        migrations.AddConstraint(
            model_name="invoice",
            constraint=models.UniqueConstraint(
                fields=("store", "reference"),
                name="core_invoice_store_reference_uniq",
            ),
        ),
    ]
