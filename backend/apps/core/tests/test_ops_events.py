from __future__ import annotations

from unittest.mock import patch

import pytest
from django.test import Client, override_settings

from apps.core.exceptions import ClientError
from apps.core.jwt_auth import ACCESS_COOKIE
from apps.core.models import User
from apps.core.ops_events import (
    acquire_browser_slot,
    browser_stream_count,
    release_browser_slot,
)
from apps.core.services import issue_tokens


@pytest.fixture(autouse=True)
def _drain_ops_browser_slots():
    yield
    while browser_stream_count() > 0:
        release_browser_slot()


def _ops_user(phone: str, role: str) -> User:
    user = User.objects.create_user(phone=phone, password="testpass123")
    user.ops_role = role
    user.save(update_fields=["ops_role"])
    return user


def _fake_ops_stream():
    return iter(['event: connected\ndata: {"ok": true}\n\n'])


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


@pytest.mark.django_db
@override_settings(STARPAY_OPS_TOKEN="super-secret-ops-token")
@patch("apps.core.ops_routes.iter_ops_browser_stream", side_effect=_fake_ops_stream)
def test_ops_events_starpay_role_stream_hides_token(_stream):
    user = _ops_user("+998901110003", User.OpsRole.STARPAY)
    response = _auth_client(user).get("/api/ops/events")
    assert response.status_code == 200
    assert response["Content-Type"].startswith("text/event-stream")
    _assert_no_ops_token(response)
    response.close()


@pytest.mark.django_db
def test_ops_events_bitz_role_is_403():
    user = _ops_user("+998901110004", User.OpsRole.BITZ)
    response = _auth_client(user).get("/api/ops/events")
    assert response.status_code == 403
    _assert_no_ops_token(response)
    assert browser_stream_count() == 0


@pytest.mark.django_db
@override_settings(STARPAY_OPS_TOKEN="super-secret-ops-token")
@patch("apps.core.ops_routes.iter_ops_browser_stream", side_effect=_fake_ops_stream)
def test_ops_events_third_overlapping_stream_is_busy(_stream):
    user = _ops_user("+998901110005", User.OpsRole.OWNER)
    client = _auth_client(user)
    held = []
    try:
        for _ in range(2):
            opened = client.get("/api/ops/events")
            assert opened.status_code == 200
            held.append(opened)
        assert browser_stream_count() == 2
        busy = client.get("/api/ops/events")
        assert busy.status_code == 503
        assert busy.json() == {"detail": "Ops events are busy", "code": "OPS_EVENTS_BUSY"}
        assert busy["Retry-After"] == "5"
        _assert_no_ops_token(busy)
        assert browser_stream_count() == 2
    finally:
        for opened in held:
            opened.close()


@pytest.mark.django_db
@override_settings(STARPAY_OPS_TOKEN="super-secret-ops-token")
@patch("apps.core.ops_routes.iter_ops_browser_stream", side_effect=_fake_ops_stream)
def test_ops_events_slot_reusable_after_stream_closed(_stream):
    user = _ops_user("+998901110006", User.OpsRole.OWNER)
    client = _auth_client(user)
    held = []
    try:
        for _ in range(2):
            opened = client.get("/api/ops/events")
            assert opened.status_code == 200
            held.append(opened)
        busy = client.get("/api/ops/events")
        assert busy.status_code == 503
        first = held.pop()
        b"".join(first.streaming_content)
        assert browser_stream_count() == 1
        reopened = client.get("/api/ops/events")
        assert reopened.status_code == 200
        held.append(reopened)
        assert browser_stream_count() == 2
    finally:
        for opened in held:
            opened.close()


def test_ops_events_failed_acquire_does_not_increment_counter():
    assert acquire_browser_slot() is True
    assert acquire_browser_slot() is True
    assert browser_stream_count() == 2
    assert acquire_browser_slot() is False
    assert browser_stream_count() == 2
    release_browser_slot()
    release_browser_slot()
    assert browser_stream_count() == 0


def test_client_error_positional_constructor_keeps_empty_headers():
    err = ClientError("AUTH_REQUIRED", "Authentication required", 401)
    assert err.code == "AUTH_REQUIRED"
    assert err.detail == "Authentication required"
    assert err.status_code == 401
    assert err.headers == {}


@pytest.mark.django_db
def test_ops_events_releases_slot_when_stream_setup_fails():
    user = _ops_user("+998901110007", User.OpsRole.OWNER)
    client = _auth_client(user)
    with patch(
        "apps.core.ops_routes.StreamingHttpResponse",
        side_effect=RuntimeError("setup failed"),
    ):
        with pytest.raises(RuntimeError, match="setup failed"):
            client.get("/api/ops/events")
    assert browser_stream_count() == 0
