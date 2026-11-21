from django.apps import AppConfig


class CoreConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.core"
    verbose_name = "StoreBox Core"

    def ready(self) -> None:
        from django.db.models.signals import post_migrate

        from .prod_guards import validate_production_settings
        from .signals import on_post_migrate

        post_migrate.connect(on_post_migrate, sender=self)
        # Skip during migrate/makemigrations (settings may be incomplete).
        import sys

        if "migrate" not in sys.argv and "makemigrations" not in sys.argv:
            validate_production_settings()
