from __future__ import annotations

from unittest.mock import patch

import pytest
from django.test import Client, override_settings

from apps.core.jwt_auth import ACCESS_COOKIE
from apps.core.models import User
from apps.core.services import issue_tokens


def _auth_client(user: User) -> Client:
    client = Client()
    access, _refresh = issue_tokens(user=user, store_id=None)
    client.cookies[ACCESS_COOKIE] = access
    return client


def _assert_no_ops_token(response) -> None:
    body = b"".join(response.streaming_content) if getattr(response, "streaming", False) else response.content
    text = body.decode("utf-8", errors="replace") if isinstance(body, (bytes, bytearray)) else str(body)
    assert "STARPAY_OPS_TOKEN" not in text
    assert "super-secret-ops-token" not in text
    for _key, value in response.items():
        assert "super-secret-ops-token" not in str(value)
        assert "STARPAY_OPS_TOKEN" not in str(value)


@pytest.mark.django_db
def test_ops_events_without_cookie_is_401():
    response = Client().get("/api/ops/events")
    assert response.status_code == 401
    _assert_no_ops_token(response)


@pytest.mark.django_db
def test_ops_events_without_ops_role_is_403():
    user = User.objects.create_user(phone="+998901110001", password="testpass123")
    user.ops_role = ""
    user.save(update_fields=["ops_role"])
    response = _auth_client(user).get("/api/ops/events")
    assert response.status_code == 403
    _assert_no_ops_token(response)


@pytest.mark.django_db
@override_settings(STARPAY_OPS_TOKEN="super-secret-ops-token")
@patch("apps.core.ops_routes.release_browser_slot")
@patch("apps.core.ops_routes.acquire_browser_slot", return_value=True)
@patch(
    "apps.core.ops_routes.iter_ops_browser_stream",
    return_value=iter(["event: connected\ndata: {\"ok\": true}\n\n"]),
)
def test_ops_events_owner_stream_hides_token(_stream, _acquire, _release):
    user = User.objects.create_user(phone="+998901110002", password="testpass123")
    user.ops_role = User.OpsRole.OWNER
    user.save(update_fields=["ops_role"])
    response = _auth_client(user).get("/api/ops/events")
    assert response.status_code == 200
    assert response["Content-Type"].startswith("text/event-stream")
    _assert_no_ops_token(response)
