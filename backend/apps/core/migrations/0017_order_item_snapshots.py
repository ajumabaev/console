from django.db import migrations, models


def backfill_order_snapshots(apps, schema_editor):
    Order = apps.get_model("core", "Order")
    OrderItem = apps.get_model("core", "OrderItem")

    for order in Order.objects.select_related("customer").iterator(chunk_size=200):
        customer = order.customer
        Order.objects.filter(pk=order.pk).update(
            customer_display_name=(customer.display_name or "")[:200],
            customer_username=(customer.username or "")[:64],
            customer_phone=(customer.phone or "")[:32],
        )

    for item in OrderItem.objects.select_related("product", "product__category").iterator(
        chunk_size=200
    ):
        product = item.product
        if product is None:
            continue
        category = getattr(product, "category", None)
        OrderItem.objects.filter(pk=item.pk).update(
            sku=(product.sku or "")[:64],
            category_name=((category.name if category is not None else "") or "")[:120],
        )


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0016_notification_title_customer_flags"),
    ]

    operations = [
        migrations.AddField(
            model_name="order",
            name="customer_display_name",
            field=models.CharField(blank=True, default="", max_length=200),
        ),
        migrations.AddField(
            model_name="order",
            name="customer_username",
            field=models.CharField(blank=True, default="", max_length=64),
        ),
        migrations.AddField(
            model_name="order",
            name="customer_phone",
            field=models.CharField(blank=True, default="", max_length=32),
        ),
        migrations.AddField(
            model_name="orderitem",
            name="sku",
            field=models.CharField(blank=True, default="", max_length=64),
        ),
        migrations.AddField(
            model_name="orderitem",
            name="category_name",
            field=models.CharField(blank=True, default="", max_length=120),
        ),
        migrations.RunPython(backfill_order_snapshots, migrations.RunPython.noop),
    ]
