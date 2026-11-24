from __future__ import annotations

from unittest.mock import MagicMock

from django.test import SimpleTestCase, override_settings

from apps.core.device_fingerprint import DEVICE_HEADER, device_fp_from_request
from apps.core.exceptions import ClientError


class DeviceFingerprintTests(SimpleTestCase):
    def test_accepts_client_header(self) -> None:
        request = MagicMock()
        request.headers = {DEVICE_HEADER: "abc12345_device"}
        request.META = {}
        self.assertEqual(device_fp_from_request(request), "abc12345_device")

    @override_settings(ENVIRONMENT="production")
    def test_production_requires_header(self) -> None:
        request = MagicMock()
        request.headers = {}
        request.META = {"HTTP_USER_AGENT": "Mozilla", "REMOTE_ADDR": "1.2.3.4"}
        with self.assertRaises(ClientError) as ctx:
            device_fp_from_request(request)
        self.assertEqual(ctx.exception.code, "DEVICE_REQUIRED")