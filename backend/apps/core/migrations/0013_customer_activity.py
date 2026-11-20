from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0012_order_status_event"),
    ]

    operations = [
        migrations.CreateModel(
            name="CustomerActivity",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                (
                    "kind",
                    models.CharField(
                        choices=[
                            ("order_created", "Order created"),
                            ("product_viewed", "Product viewed"),
                            ("cart_added", "Added to cart"),
                            ("login", "Login"),
                            ("category_viewed", "Category viewed"),
                        ],
                        db_index=True,
                        max_length=32,
                    ),
                ),
                ("detail", models.CharField(blank=True, default="", max_length=256)),
                ("created_at", models.DateTimeField(db_index=True)),
                (
                    "customer",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="activities",
                        to="core.storecustomer",
                    ),
                ),
                (
                    "store",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="customer_activities",
                        to="core.store",
                    ),
                ),
            ],
            options={
                "ordering": ["-created_at", "-id"],
            },
        ),
        migrations.AddIndex(
            model_name="customeractivity",
            index=models.Index(
                fields=["store", "customer", "created_at"],
                name="core_custact_store_cust_at_idx",
            ),
        ),
        migrations.AddIndex(
            model_name="customeractivity",
            index=models.Index(
                fields=["store", "kind", "created_at"],
                name="core_custact_kind_at_idx",
            ),
        ),
    ]
