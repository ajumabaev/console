from unittest.mock import MagicMock, patch

from django.test import override_settings

from apps.core.media_derivatives import (
    COVER_VARIANT_WIDTHS,
    derivative_object_key,
    ensure_media_derivatives,
    variant_urls_for_stored_url,
    variant_urls_from_keys,
)


def test_derivative_object_key():
    assert derivative_object_key("library/3/2026/01/abc.jpg", 384) == "library/3/2026/01/abc_w384.webp"


@override_settings(USE_R2_MEDIA=True, MEDIA_URL="/media/")
def test_variant_urls_from_keys_uses_cdn():
    with patch("config.storage_backends.public_object_in_r2", return_value=True), patch(
        "config.storage_backends.public_cdn_url",
        return_value="https://media.test/library/1/x_w96.webp",
    ):
        urls = variant_urls_from_keys({"96": "library/1/x_w96.webp"})
        assert urls["96"] == "https://media.test/library/1/x_w96.webp"


def test_ensure_derivatives_skips_without_file():
    asset = MagicMock()
    asset.kind = "image"
    asset.file = None
    assert ensure_media_derivatives(asset) == {}


def test_cover_variant_widths_tuple():
    assert COVER_VARIANT_WIDTHS == (96, 192, 384, 1080)


@override_settings(MEDIA_URL="/media/")
def test_variant_urls_for_stored_cdn_url():
    urls = variant_urls_for_stored_url("https://media.test/library/1/2026/01/abc.jpg")
    assert urls["96"] == "https://media.test/library/1/2026/01/abc_w96.webp"
    assert urls["1080"] == "https://media.test/library/1/2026/01/abc_w1080.webp"


@override_settings(MEDIA_URL="/media/")
def test_variant_urls_for_stored_local_media_url():
    urls = variant_urls_for_stored_url("/media/library/1/abc.png")
    assert urls["192"] == "/media/library/1/abc_w192.webp"


@override_settings(MEDIA_URL="/media/")
def test_variant_urls_for_stored_url_ignores_non_library():
    assert variant_urls_for_stored_url("https://cdn.example.com/products/a.jpg") == {}
    assert variant_urls_for_stored_url("https://media.test/library/1/abc_w384.webp") == {}
    assert variant_urls_for_stored_url("") == {}