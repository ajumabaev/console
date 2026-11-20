# StoreBot token fingerprint — uniqueness among running bots.

import hashlib

from django.db import migrations, models


def backfill_token_fingerprints(apps, schema_editor):
    StoreBot = apps.get_model("core", "StoreBot")
    from apps.core.crypto import decrypt_text

    for bot in StoreBot.objects.exclude(token_encrypted="").only("id", "token_encrypted"):
        plain = decrypt_text(bot.token_encrypted)
        if not plain:
            continue
        cleaned = plain.strip()
        if not cleaned:
            continue
        StoreBot.objects.filter(pk=bot.pk).update(
            token_fingerprint=hashlib.sha256(cleaned.encode("utf-8")).hexdigest()
        )


def noop_reverse(apps, schema_editor):
    pass


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0022_mediaasset_store_isolation"),
    ]

    operations = [
        migrations.AddField(
            model_name="storebot",
            name="token_fingerprint",
            field=models.CharField(blank=True, db_index=True, default="", max_length=64),
        ),
        migrations.RunPython(backfill_token_fingerprints, noop_reverse),
        migrations.AddConstraint(
            model_name="storebot",
            constraint=models.UniqueConstraint(
                condition=models.Q(is_running=True) & ~models.Q(token_fingerprint=""),
                fields=("token_fingerprint",),
                name="core_storebot_running_token_fp_uniq",
            ),
        ),
    ]
