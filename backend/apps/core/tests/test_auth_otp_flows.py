"""Register + password-reset OTP flow integration (redis mocked)."""

from __future__ import annotations

import json
from unittest.mock import MagicMock, patch

from django.test import SimpleTestCase, override_settings

from apps.core.exceptions import ClientError
from apps.core.otp_limits import assert_hidden_send_cooldown, record_hidden_send_cooldown
from apps.core.otp_session import issue_otp_session
from apps.core.password_otp import _reset_token_key, reset_password_with_token, verify_password_reset_otp
from apps.core.register_otp import _assert_registration_device
from apps.core.tests.test_otp_session import _FakeRedis


@override_settings(SECRET_KEY="test-secret")
class AuthOtpFlowTests(SimpleTestCase):
    def setUp(self) -> None:
        self.fake = _FakeRedis()

    def test_assert_registration_device_mismatch(self) -> None:
        pending = json.dumps({"device_fp": "dev-a"})
        with self.assertRaises(ClientError) as ctx:
            _assert_registration_device(pending, "dev-b")
        self.assertEqual(ctx.exception.code, "REGISTRATION_DEVICE_MISMATCH")

    def test_hidden_send_cooldown_uses_otp_cooldown_code(self) -> None:
        with patch("apps.core.otp_limits.get_redis", return_value=self.fake):
            record_hidden_send_cooldown(
                purpose="register",
                subject="+998901112233",
                device_fp="dev-1",
            )
            with self.assertRaises(ClientError) as ctx:
                assert_hidden_send_cooldown(
                    purpose="register",
                    subject="+998901112233",
                    device_fp="dev-1",
                )
        self.assertEqual(ctx.exception.code, "OTP_COOLDOWN")

    def test_reset_token_device_binding(self) -> None:
        user = MagicMock()
        user.id = 7
        user.is_partner = False

        with patch("apps.core.password_otp.get_redis", return_value=self.fake):
            with patch("apps.core.otp_session.get_redis", return_value=self.fake):
                with patch("apps.core.password_otp.User") as user_model:
                    user_model.objects.filter.return_value.only.return_value.first.return_value = user

                    issue_otp_session(
                        purpose="reset",
                        subject="+998901112233",
                        account_key="user:7",
                        device_fp="browser-a",
                        code="123456",
                    )
                    out = verify_password_reset_otp(
                        phone="+998901112233",
                        code="123456",
                        device_fp="browser-a",
                    )
                    token = out["reset_token"]
                    user_model.objects.filter.return_value.first.return_value = user

                    with self.assertRaises(ClientError) as ctx:
                        reset_password_with_token(
                            reset_token=token,
                            new_password="newpass12",
                            device_fp="browser-b",
                        )
                    self.assertEqual(ctx.exception.code, "RESET_DEVICE_MISMATCH")

                    user.set_password = MagicMock()
                    user.save = MagicMock()
                    reset_password_with_token(
                        reset_token=token,
                        new_password="newpass12",
                        device_fp="browser-a",
                    )
                    user.set_password.assert_called_once()
                    self.assertFalse(self.fake.exists(_reset_token_key(token)))