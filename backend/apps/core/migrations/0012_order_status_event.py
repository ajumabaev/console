from django.db import migrations, models
import django.db.models.deletion


def forwards(apps, schema_editor):
    Order = apps.get_model("core", "Order")
    OrderStatusEvent = apps.get_model("core", "OrderStatusEvent")
    pipeline = ["new", "confirmed", "assembling", "delivering", "completed"]
    batch: list = []
    for order in Order.objects.all().iterator(chunk_size=200):
        created = order.created_at
        updated = order.updated_at or created
        if order.status == "cancelled":
            batch.append(
                OrderStatusEvent(order_id=order.id, status="new", created_at=created)
            )
            batch.append(
                OrderStatusEvent(
                    order_id=order.id, status="cancelled", created_at=updated
                )
            )
            continue
        if order.status not in pipeline:
            batch.append(
                OrderStatusEvent(
                    order_id=order.id, status=order.status, created_at=created
                )
            )
            continue
        end_idx = pipeline.index(order.status)
        span = max((updated - created).total_seconds(), 0.0)
        step = span / end_idx if end_idx > 0 else 0.0
        for i, status in enumerate(pipeline[: end_idx + 1]):
            at = created if i == 0 else created + (updated - created) * i / end_idx
            if end_idx > 0 and i > 0 and step == 0:
                at = created
            batch.append(
                OrderStatusEvent(order_id=order.id, status=status, created_at=at)
            )
        if len(batch) >= 500:
            OrderStatusEvent.objects.bulk_create(batch)
            batch.clear()
    if batch:
        OrderStatusEvent.objects.bulk_create(batch)


def backwards(apps, schema_editor):
    OrderStatusEvent = apps.get_model("core", "OrderStatusEvent")
    OrderStatusEvent.objects.all().delete()


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0011_order_status_pipeline"),
    ]

    operations = [
        migrations.CreateModel(
            name="OrderStatusEvent",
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
                    "status",
                    models.CharField(
                        choices=[
                            ("new", "New"),
                            ("confirmed", "Confirmed"),
                            ("assembling", "Assembling"),
                            ("delivering", "Delivering"),
                            ("completed", "Completed"),
                            ("cancelled", "Cancelled"),
                        ],
                        db_index=True,
                        max_length=16,
                    ),
                ),
                ("created_at", models.DateTimeField(db_index=True)),
                (
                    "order",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="status_events",
                        to="core.order",
                    ),
                ),
            ],
            options={
                "ordering": ["created_at", "id"],
            },
        ),
        migrations.AddIndex(
            model_name="orderstatusevent",
            index=models.Index(
                fields=["order", "created_at"],
                name="core_ordstatus_order_at_idx",
            ),
        ),
        migrations.RunPython(forwards, backwards),
    ]
