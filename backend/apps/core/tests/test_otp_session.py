"""OTP session binding tests (device + account, single-use)."""

from __future__ import annotations

from unittest.mock import patch

from django.test import SimpleTestCase, override_settings

from apps.core.exceptions import ClientError
from apps.core.otp_session import issue_otp_session, verify_otp_session


class _FakeRedis:
    def __init__(self) -> None:
        self._data: dict[str, str] = {}
        self._ttl: dict[str, int] = {}

    def get(self, key: str) -> str | None:
        return self._data.get(key)

    def exists(self, key: str) -> int:
        return 1 if key in self._data else 0

    def setex(self, key: str, ttl: int, value: str) -> None:
        self._data[key] = value
        self._ttl[key] = ttl

    def delete(self, *keys: str) -> int:
        n = 0
        for key in keys:
            if self._data.pop(key, None) is not None:
                n += 1
            self._ttl.pop(key, None)
        return n

    def incr(self, key: str) -> int:
        cur = int(self._data.get(key) or 0) + 1
        self._data[key] = str(cur)
        return cur

    def expire(self, key: str, ttl: int) -> None:
        if key in self._data:
            self._ttl[key] = ttl

    def pipeline(self) -> _Pipeline:
        return _Pipeline(self)


class _Pipeline:
    def __init__(self, redis: _FakeRedis) -> None:
        self._redis = redis
        self._ops: list[tuple[str, tuple]] = []

    def setex(self, key: str, ttl: int, value: str) -> _Pipeline:
        self._ops.append(("setex", (key, ttl, value)))
        return self

    def delete(self, *keys: str) -> _Pipeline:
        self._ops.append(("delete", keys))
        return self

    def execute(self) -> list:
        for op, args in self._ops:
            if op == "setex":
                self._redis.setex(*args)
            elif op == "delete":
                self._redis.delete(*args)
        self._ops.clear()
        return []


@override_settings(SECRET_KEY="test-otp-secret")
class OtpSessionTests(SimpleTestCase):
    def setUp(self) -> None:
        self.fake = _FakeRedis()

    def _issue(self, *, device: str = "device-a", code: str = "123456") -> None:
        with patch("apps.core.otp_session.get_redis", return_value=self.fake):
            issue_otp_session(
                purpose="register",
                subject="+998901234567",
                account_key="reg_pending:+998901234567",
                device_fp=device,
                code=code,
            )

    def test_verify_success_consumes_session(self) -> None:
        self._issue()
        with patch("apps.core.otp_session.get_redis", return_value=self.fake):
            verify_otp_session(
                purpose="register",
                subject="+998901234567",
                account_key="reg_pending:+998901234567",
                device_fp="device-a",
                code="123456",
            )
        with patch("apps.core.otp_session.get_redis", return_value=self.fake):
            with self.assertRaises(ClientError) as ctx:
                verify_otp_session(
                    purpose="register",
                    subject="+998901234567",
                    account_key="reg_pending:+998901234567",
                    device_fp="device-a",
                    code="123456",
                )
        self.assertEqual(ctx.exception.code, "OTP_EXPIRED")

    def test_wrong_device_rejected(self) -> None:
        self._issue(device="device-a")
        with patch("apps.core.otp_session.get_redis", return_value=self.fake):
            with self.assertRaises(ClientError) as ctx:
                verify_otp_session(
                    purpose="register",
                    subject="+998901234567",
                    account_key="reg_pending:+998901234567",
                    device_fp="device-b",
                    code="123456",
                )
        self.assertEqual(ctx.exception.code, "OTP_DEVICE_MISMATCH")

    def test_wrong_account_rejected(self) -> None:
        self._issue()
        with patch("apps.core.otp_session.get_redis", return_value=self.fake):
            with self.assertRaises(ClientError) as ctx:
                verify_otp_session(
                    purpose="register",
                    subject="+998901234567",
                    account_key="user:99",
                    device_fp="device-a",
                    code="123456",
                )
        self.assertIn(ctx.exception.code, {"OTP_SESSION_MISMATCH", "OTP_EXPIRED"})