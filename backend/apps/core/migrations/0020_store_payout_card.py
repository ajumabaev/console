from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0019_order_invoice_snapshots"),
    ]

    operations = [
        migrations.AddField(
            model_name="store",
            name="payout_card_brand",
            field=models.CharField(blank=True, default="", max_length=16),
        ),
        migrations.AddField(
            model_name="store",
            name="payout_card_encrypted",
            field=models.TextField(blank=True, default=""),
        ),
        migrations.AddField(
            model_name="store",
            name="payout_card_last4",
            field=models.CharField(blank=True, default="", max_length=4),
        ),
        migrations.AddField(
            model_name="store",
            name="payout_holder_first_name",
            field=models.CharField(blank=True, default="", max_length=64),
        ),
        migrations.AddField(
            model_name="store",
            name="payout_holder_last_name",
            field=models.CharField(blank=True, default="", max_length=64),
        ),
    ]
