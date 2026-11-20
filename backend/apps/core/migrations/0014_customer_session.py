from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0013_customer_activity"),
    ]

    operations = [
        migrations.AddField(
            model_name="storecustomer",
            name="last_seen_at",
            field=models.DateTimeField(blank=True, db_index=True, null=True),
        ),
        migrations.CreateModel(
            name="CustomerSession",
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
                ("client_session_id", models.CharField(db_index=True, max_length=64)),
                ("device_label", models.CharField(blank=True, default="", max_length=128)),
                (
                    "device_type",
                    models.CharField(
                        blank=True,
                        choices=[
                            ("mobile", "Mobile"),
                            ("desktop", "Desktop"),
                            ("tablet", "Tablet"),
                            ("unknown", "Unknown"),
                        ],
                        default="",
                        max_length=16,
                    ),
                ),
                ("ip_address", models.CharField(blank=True, default="", max_length=64)),
                ("location", models.CharField(blank=True, default="", max_length=128)),
                ("started_at", models.DateTimeField(db_index=True)),
                ("last_active_at", models.DateTimeField(db_index=True)),
                ("ended_at", models.DateTimeField(blank=True, db_index=True, null=True)),
                (
                    "customer",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="sessions",
                        to="core.storecustomer",
                    ),
                ),
                (
                    "store",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="customer_sessions",
                        to="core.store",
                    ),
                ),
            ],
            options={
                "ordering": ["-last_active_at", "-id"],
            },
        ),
        migrations.AddIndex(
            model_name="customersession",
            index=models.Index(
                fields=["store", "customer", "-last_active_at"],
                name="core_csess_cust_act_idx",
            ),
        ),
        migrations.AddConstraint(
            model_name="customersession",
            constraint=models.UniqueConstraint(
                fields=("store", "customer", "client_session_id"),
                name="core_csess_client_uniq",
            ),
        ),
    ]