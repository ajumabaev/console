"""Smoke tests for production security gates (no DB required for most)."""

from __future__ import annotations

import hmac
import hashlib

from django.test import SimpleTestCase, override_settings


class InPayWebhookSecretTests(SimpleTestCase):
    def test_verify_hmac_body_signature(self):
        from apps.core.providers.inpay import verify_hmac_body_signature

        secret = "test-webhook-secret"
        body = '{"status":"paid"}'
        sig = hmac.new(secret.encode(), body.encode(), hashlib.sha256).hexdigest()
        self.assertTrue(verify_hmac_body_signature(body, sig, secret=secret))
        self.assertFalse(verify_hmac_body_signature(body, "deadbeef", secret=secret))


class ProdGuardsTests(SimpleTestCase):
    @override_settings(ENVIRONMENT="production", SECRET_KEY="change-me-django-secret")
    def test_weak_secret_rejected(self):
        from django.core.exceptions import ImproperlyConfigured

        from apps.core.prod_guards import validate_production_settings

        with self.assertRaises(ImproperlyConfigured):
            validate_production_settings()


class JwtDenylistFailClosedTests(SimpleTestCase):
    def test_missing_jti_is_revoked(self):
        from apps.core.jwt_auth import is_refresh_revoked

        self.assertTrue(is_refresh_revoked(""))
