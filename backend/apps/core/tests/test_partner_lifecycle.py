"""Partner account lifecycle driven by StarPay over the internal API."""

from __future__ import annotations

from unittest.mock import patch

import pytest
from django.test import Client, override_settings

from apps.core.jwt_auth import ACCESS_COOKIE
from apps.core.models import User
from apps.core.services import get_user_from_access, issue_tokens

TOKEN = "starpay-ops-test-token"
PHONE = "+998901110001"
USERNAME = "ada"
PASSWORD = "partner-pass"


def _client() -> Client:
    return Client()


def _post(client: Client, path: str, body: dict, *, token: str = TOKEN):
    return client.post(
        path,
        data=body,
        content_type="application/json",
        HTTP_X_INTERNAL_TOKEN=token,
    )


@pytest.fixture
def partner(db):
    return User.objects.create_user(PHONE, PASSWORD, ops_role=User.OpsRole.STARPAY, phone_verified=True)


@override_settings(STARPAY_OPS_TOKEN=TOKEN)
@pytest.mark.django_db
def test_create_change_and_reject_foreign_token():
    client = _client()
    denied = _post(client, "/api/internal/partners", {"username": USERNAME, "password": PASSWORD}, token="nope")
    assert denied.status_code == 403

    rejected = _post(client, "/api/internal/partners", {"username": "+998901110001", "password": PASSWORD})
    assert rejected.status_code == 400
    assert rejected.json()["code"] == "INVALID_USERNAME"

    created = _post(client, "/api/internal/partners", {"username": USERNAME, "password": PASSWORD, "name": "Ada"})
    assert created.status_code == 200
    assert created.json()["username"] == USERNAME
    user = User.objects.get(pk=created.json()["id"])
    assert user.ops_role == User.OpsRole.STARPAY
    assert user.username == USERNAME
    assert user.phone != USERNAME
    assert user.is_partner is True
    assert user.check_password(PASSWORD)

    signed_in = client.post(
        "/api/auth/login",
        data={"phone": USERNAME, "password": PASSWORD},
        content_type="application/json",
    )
    assert signed_in.status_code == 200

    changed = _post(
        client,
        f"/api/internal/partners/{user.pk}",
        {"username": "bea", "password": "new-secret"},
    )
    assert changed.status_code == 200
    user.refresh_from_db()
    assert user.username == "bea"
    assert user.check_password("new-secret")
    assert user.session_version == 1


@override_settings(STARPAY_OPS_TOKEN=TOKEN)
@pytest.mark.django_db
def test_block_invalidates_session_and_login(partner):
    access, _refresh = issue_tokens(user=partner, store_id=None)
    client = _client()
    blocked = _post(client, f"/api/internal/partners/{partner.pk}", {"blocked": True})
    assert blocked.status_code == 200
    partner.refresh_from_db()
    assert partner.is_active is False
    assert partner.session_version == 1
    assert get_user_from_access(access) is None

    login = client.post(
        "/api/auth/login",
        data={"phone": PHONE, "password": PASSWORD},
        content_type="application/json",
    )
    assert login.status_code == 403
    assert login.json()["code"] == "USER_BLOCKED"


@override_settings(STARPAY_OPS_TOKEN=TOKEN)
@pytest.mark.django_db
def test_freeze_allows_get_and_rejects_mutation(partner):
    client = _client()
    frozen = _post(client, f"/api/internal/partners/{partner.pk}", {"frozen": True})
    assert frozen.status_code == 200
    partner.refresh_from_db()
    assert partner.account_frozen is True
    assert partner.session_version == 0

    access, _refresh = issue_tokens(user=partner, store_id=None)
    authed = _client()
    authed.cookies[ACCESS_COOKIE] = access
    with patch("apps.core.ops_settings.fetch_project", return_value={"cards": []}):
        reading = authed.get("/api/ops/settings")
    assert reading.status_code == 200
    writing = authed.post(
        "/api/ops/settings/cards",
        data={
            "card_number": "9860123456789012",
            "holder_first_name": "Ada",
            "holder_last_name": "Partner",
            "brand": "humo",
        },
        content_type="application/json",
    )
    assert writing.status_code == 403
    assert writing.json()["code"] == "PARTNER_FROZEN"


@override_settings(STARPAY_OPS_TOKEN=TOKEN)
@pytest.mark.django_db
def test_delete_keeps_the_row(partner):
    client = _client()
    deleted = _post(client, f"/api/internal/partners/{partner.pk}", {"deleted": True})
    assert deleted.status_code == 200
    partner.refresh_from_db()
    assert partner.is_active is False
    assert User.objects.filter(pk=partner.pk).exists()
    assert partner.has_usable_password() is False


@pytest.mark.django_db
def test_partner_cannot_change_own_password(partner):
    access, _refresh = issue_tokens(user=partner, store_id=None)
    client = _client()
    client.cookies[ACCESS_COOKIE] = access
    response = client.post(
        "/api/me/password",
        data={"current_password": PASSWORD, "new_password": "another-one"},
        content_type="application/json",
    )
    assert response.status_code == 403
    assert response.json()["code"] == "CREDENTIALS_MANAGED"
    partner.refresh_from_db()
    assert partner.check_password(PASSWORD)
