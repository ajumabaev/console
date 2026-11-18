from django.db import migrations, models
from django.db.models.functions import Lower


def dedupe_category_names(apps, schema_editor):
    Category = apps.get_model("core", "Category")
    seen: dict[tuple[int, str], int] = {}
    for cat in Category.objects.order_by("store_id", "id").iterator():
        key = (cat.store_id, (cat.name or "").casefold())
        if key not in seen:
            seen[key] = 1
            continue
        seen[key] += 1
        n = seen[key]
        base = (cat.name or "category").strip()[:120] or "category"
        candidate = f"{base} ({n})"
        while Category.objects.filter(store_id=cat.store_id, name__iexact=candidate).exclude(pk=cat.pk).exists():
            n += 1
            seen[key] = n
            candidate = f"{base} ({n})"
        cat.name = candidate[:128]
        cat.save(update_fields=["name"])


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0007_store_public_id_bot_webhook_secret"),
    ]

    operations = [
        migrations.RunPython(dedupe_category_names, migrations.RunPython.noop),
        migrations.AddConstraint(
            model_name="category",
            constraint=models.UniqueConstraint(
                Lower("name"),
                "store",
                name="core_category_store_name_ci_uniq",
            ),
        ),
    ]
