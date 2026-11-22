from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0028_catalog_descriptions_featured_category_parent"),
    ]

    operations = [
        migrations.AlterField(
            model_name="user",
            name="timezone",
            field=models.CharField(default="UTC", max_length=64),
        ),
    ]