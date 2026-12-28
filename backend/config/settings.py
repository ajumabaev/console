from pathlib import Path

from config import env as envcfg

BASE_DIR = Path(__file__).resolve().parent.parent

_secret = envcfg.env("SECRET_KEY")
if not _secret and envcfg.is_production():
    from django.core.exceptions import ImproperlyConfigured

    raise ImproperlyConfigured("SECRET_KEY is required in production")
SECRET_KEY = _secret or "unsafe-dev-secret-only-for-local"
DEBUG = envcfg.debug_enabled()
ALLOWED_HOSTS = envcfg.allowed_hosts()
CSRF_TRUSTED_ORIGINS = envcfg.csrf_trusted_origins()
TIME_ZONE = envcfg.TIME_ZONE
USE_TZ = True
LANGUAGE_CODE = "en"
LANGUAGES = [("en", "English"), ("ru", "Русский"), ("uz", "Oʻzbekcha")]
USE_I18N = True
SUPPORTED_LOCALES = envcfg.SUPPORTED_LOCALES
PUBLIC_ORIGIN = envcfg.public_origin()
WEBHOOK_BASE_URL = envcfg.webhook_base_url()
STOREFRONT_BASE_DOMAIN = envcfg.storefront_base_domain()
# Docker deploy image tag — bust TG WebView HTML after frontend releases (menu button URL).
STATIC_ASSET_VERSION = envcfg.env("STATIC_ASSET_VERSION", "")

INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "apps.core.apps.CoreConfig",
]

MIDDLEWARE = [
    "apps.core.middleware.EnsureHostMiddleware",
    "apps.core.middleware.ApiJsonErrorMiddleware",
    "apps.core.internal_auth.InternalServiceTokenMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "apps.core.middleware.ApiStripTrailingSlashMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "apps.core.middleware.ApiRateLimitMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]

DATABASES = {"default": envcfg.database_settings()}

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
        "OPTIONS": {"location": str(MEDIA_ROOT), "base_url": MEDIA_URL},
    },
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedStaticFilesStorage"},
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
AUTH_USER_MODEL = "core.User"

REDIS_URL = envcfg.redis_url()
# Separate Redis logical DBs: cache/carts on /0, Celery broker/results on /1.
def _redis_db_url(base: str, db: int) -> str:
    if "/0" in base or base.rstrip("/").endswith(":6379"):
        if base.rstrip("/").endswith(":6379"):
            return f"{base.rstrip('/')}/{db}"
        return base.rsplit("/", 1)[0] + f"/{db}"
    return base

REDIS_CACHE_URL = _redis_db_url(REDIS_URL, 0)
REDIS_CELERY_URL = _redis_db_url(REDIS_URL, 1)

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.redis.RedisCache",
        "LOCATION": REDIS_CACHE_URL,
        "KEY_PREFIX": "storebox",
        "TIMEOUT": 300,
    }
}

CELERY_BROKER_URL = REDIS_CELERY_URL
CELERY_RESULT_BACKEND = REDIS_CELERY_URL

# Cloudflare R2 (S3 API) — public CDN bucket + private bucket; gradual migration off VPS disk.
AWS_STORAGE_BUCKET_NAME = envcfg.env("AWS_STORAGE_BUCKET_NAME")  # legacy alias → public
AWS_PUBLIC_BUCKET_NAME = envcfg.env("AWS_PUBLIC_BUCKET_NAME") or AWS_STORAGE_BUCKET_NAME
AWS_PRIVATE_BUCKET_NAME = envcfg.env("AWS_PRIVATE_BUCKET_NAME")
AWS_S3_ENDPOINT_URL = envcfg.env("AWS_S3_ENDPOINT_URL")
AWS_ACCESS_KEY_ID = envcfg.env("AWS_ACCESS_KEY_ID")
AWS_SECRET_ACCESS_KEY = envcfg.env("AWS_SECRET_ACCESS_KEY")
AWS_S3_REGION_NAME = envcfg.env("AWS_S3_REGION_NAME", "auto")
AWS_S3_PUBLIC_CUSTOM_DOMAIN = envcfg.env("AWS_S3_PUBLIC_CUSTOM_DOMAIN")
_r2_credentials = bool(
    AWS_S3_ENDPOINT_URL and AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY
)
USE_R2_MEDIA = _r2_credentials and bool(AWS_PUBLIC_BUCKET_NAME and AWS_PRIVATE_BUCKET_NAME)
USE_S3_MEDIA = USE_R2_MEDIA  # backward-compatible flag for backup/docs

if USE_R2_MEDIA:
    STORAGES["default"] = {
        "BACKEND": "config.storage_backends.GradualPublicStorage",
    }
    STORAGES["private"] = {
        "BACKEND": "config.storage_backends.GradualPrivateStorage",
    }

CELERY_TASK_ACKS_LATE = True
CELERY_WORKER_PREFETCH_MULTIPLIER = 1
CELERY_BROKER_CONNECTION_RETRY_ON_STARTUP = True
CELERY_TASK_DEFAULT_QUEUE = "default"
CELERY_BEAT_SCHEDULE = {
    "expire-store-subscriptions-every-5-min": {
        "task": "apps.core.tasks.expire_store_subscriptions",
        "schedule": 300.0,
    },
    "reconcile-pending-inpay-every-1-min": {
        "task": "apps.core.tasks.reconcile_pending_inpay_invoices",
        "schedule": 60.0,
    },
    "reconcile-pending-storefront-payments-every-1-min": {
        "task": "apps.core.tasks.reconcile_pending_storefront_payments",
        "schedule": 60.0,
    },
    "ping-worker-every-5-min": {
        "task": "apps.core.tasks.ping_worker",
        "schedule": 300.0,
    },
}

SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = True

if envcfg.is_production():
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_SSL_REDIRECT = False

INTERNAL_SERVICE_TOKEN = envcfg.env("INTERNAL_SERVICE_TOKEN")
STARPAY_INTERNAL_URL = envcfg.env("STARPAY_INTERNAL_URL", "http://starpay-api:8000").rstrip("/")
BITZ_INTERNAL_URL = envcfg.env("BITZ_INTERNAL_URL", "http://bitz-api:8000").rstrip("/")
STARPAY_OPS_TOKEN = envcfg.env("STARPAY_OPS_TOKEN")
BITZ_OPS_TOKEN = envcfg.env("BITZ_OPS_TOKEN")
FERNET_KEY = envcfg.env("FERNET_KEY")
ENVIRONMENT = envcfg.environment_name()
BILLING_PAYEE_NAME = envcfg.env("BILLING_PAYEE_NAME", "Console")
BILLING_PAYEE_DETAILS = envcfg.env("BILLING_PAYEE_DETAILS", "")

SENTRY_DSN = envcfg.env("SENTRY_DSN")
if SENTRY_DSN:
    try:
        import sentry_sdk
        from sentry_sdk.integrations.celery import CeleryIntegration
        from sentry_sdk.integrations.django import DjangoIntegration

        sentry_sdk.init(
            dsn=SENTRY_DSN,
            integrations=[DjangoIntegration(), CeleryIntegration()],
            environment=ENVIRONMENT,
            traces_sample_rate=0.05,
            send_default_pii=False,
        )
    except Exception:  # noqa: BLE001
        pass

# Yandex Maps JS (client) + Geosuggest / Geocoder (server) — same keys as NikoVella when set.
YANDEX_MAPS_API_KEY = (
    envcfg.env("YANDEX_MAPS_API_KEY")
    or envcfg.env("NEXT_PUBLIC_YANDEX_MAPS_API_KEY")
    or ""
).strip()
YANDEX_GEOSUGGEST_API_KEY = (envcfg.env("YANDEX_GEOSUGGEST_API_KEY") or "").strip()
YANDEX_GEOCODER_API_KEY = (envcfg.env("YANDEX_GEOCODER_API_KEY") or "").strip()

# inPAY (Click / Payme) — same merchant credentials pattern as NikoVella.
INPAY_BASE_URL = envcfg.env("INPAY_BASE_URL", "https://inpay.uz/api/v1") or "https://inpay.uz/api/v1"
INPAY_MERCHANT_ID = envcfg.env("INPAY_MERCHANT_ID")
INPAY_MERCHANT_TOKEN = envcfg.env("INPAY_MERCHANT_TOKEN")
INPAY_WEBHOOK_SECRET = envcfg.env("INPAY_WEBHOOK_SECRET")

# USMS SMS OTP — backend/celery only. Never pass these to the frontend service.
USMS_BASE_URL = (envcfg.env("USMS_BASE_URL", "https://usms.uz/api/v1") or "https://usms.uz/api/v1").rstrip("/")
USMS_LOGIN = (envcfg.env("USMS_LOGIN") or "").strip()
USMS_SECRET = (envcfg.env("USMS_SECRET") or "").strip()
USMS_FROM = (envcfg.env("USMS_FROM", "4546") or "4546").strip()
try:
    USMS_TEMPLATE_ID = int(envcfg.env("USMS_TEMPLATE_ID", "0") or "0")
except ValueError:
    USMS_TEMPLATE_ID = 0

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 8}},
]

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "filters": {
        "redact_sensitive": {"()": "apps.core.logging_filters.RedactSensitiveFilter"},
    },
    "formatters": {
        "default": {
            "()": "apps.core.logging_filters.RedactingFormatter",
            "format": "%(asctime)s %(levelname)s %(name)s %(message)s",
        }
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "default",
            "filters": ["redact_sensitive"],
        }
    },
    "root": {"handlers": ["console"], "level": "INFO"},
    "loggers": {
        "httpx": {"level": "WARNING", "handlers": ["console"], "propagate": False},
        "httpcore": {"level": "WARNING", "handlers": ["console"], "propagate": False},
        "urllib3": {"level": "WARNING", "handlers": ["console"], "propagate": False},
        # Gunicorn must use the same redacting console handler.
        "gunicorn.error": {"handlers": ["console"], "level": "INFO", "propagate": False},
        "gunicorn.access": {"handlers": ["console"], "level": "INFO", "propagate": False},
        "django.server": {"handlers": ["console"], "level": "INFO", "propagate": False},
    },
}
