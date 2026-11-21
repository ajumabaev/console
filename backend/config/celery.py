import os

from celery import Celery
from celery.signals import task_postrun, task_prerun

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

app = Celery("storebox")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()


@task_prerun.connect
def _celery_close_old_connections_prerun(*_args, **_kwargs) -> None:
    from django.db import close_old_connections

    close_old_connections()


@task_postrun.connect
def _celery_close_old_connections_postrun(*_args, **_kwargs) -> None:
    from django.db import close_old_connections

    close_old_connections()
