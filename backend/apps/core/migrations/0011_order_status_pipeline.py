from django.db import migrations, models


def forwards(apps, schema_editor):
    Order = apps.get_model("core", "Order")
    Order.objects.filter(status="processing").update(status="assembling")


def backwards(apps, schema_editor):
    Order = apps.get_model("core", "Order")
    Order.objects.filter(
        status__in=["new", "confirmed", "assembling", "delivering"]
    ).update(status="processing")


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0010_storecustomer_first_last_name"),
    ]

    operations = [
        migrations.AlterField(
            model_name="order",
            name="status",
            field=models.CharField(
                choices=[
                    ("new", "New"),
                    ("confirmed", "Confirmed"),
                    ("assembling", "Assembling"),
                    ("delivering", "Delivering"),
                    ("completed", "Completed"),
                    ("cancelled", "Cancelled"),
                ],
                db_index=True,
                default="new",
                max_length=16,
            ),
        ),
        migrations.RunPython(forwards, backwards),
    ]
