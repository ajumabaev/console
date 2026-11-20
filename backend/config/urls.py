from django.urls import path, re_path

from apps.core.api import api
from apps.core.media_views import media_serve

urlpatterns = [
    path("api/", api.urls),
    re_path(r"^media/(?P<path>.*)$", media_serve),
]
