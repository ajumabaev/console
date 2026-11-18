from django.apps import AppConfig


class CoreConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.core"
    verbose_name = "StoreBox Core"

    def ready(self) -> None:
        from django.db.models.signals import post_migrate

        from .signals import on_post_migrate

        post_migrate.connect(on_post_migrate, sender=self)
