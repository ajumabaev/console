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
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedStaticFilesStorage"},
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
AUTH_USER_MODEL = "core.User"

REDIS_URL = envcfg.redis_url()
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.redis.RedisCache",
        "LOCATION": REDIS_URL,
        "KEY_PREFIX": "storebox",
        "TIMEOUT": 300,
    }
}

SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = True

if envcfg.is_production():
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_SSL_REDIRECT = False

INTERNAL_SERVICE_TOKEN = envcfg.env("INTERNAL_SERVICE_TOKEN")
FERNET_KEY = envcfg.env("FERNET_KEY")
ENVIRONMENT = envcfg.environment_name()
BILLING_PAYEE_NAME = envcfg.env("BILLING_PAYEE_NAME", "StoreBox")
BILLING_PAYEE_DETAILS = envcfg.env("BILLING_PAYEE_DETAILS", "")

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 6}},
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
    },
}
