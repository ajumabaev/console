from __future__ import annotations

import hashlib
import mimetypes
import uuid

from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models.functions import Lower
from django.utils import timezone
from django.utils.translation import gettext_lazy as _


class MediaKind(models.TextChoices):
    IMAGE = "image", "Image"
    VIDEO = "video", "Video"
    FILE = "file", "File"


_IMAGE_EXTENSIONS = frozenset({"jpg", "jpeg", "png", "webp", "gif", "bmp", "avif"})
_VIDEO_EXTENSIONS = frozenset({"mp4", "webm", "mov", "m4v"})
# Product/media library: images + short video only (no pdf/bin).
_SAFE_UPLOAD_EXTENSIONS = _IMAGE_EXTENSIONS | _VIDEO_EXTENSIONS
_MAX_UPLOAD_BYTES = 8 * 1024 * 1024


def detect_media_kind(name: str, mime: str = "") -> str:
    ext = (name.rsplit(".", 1)[-1] if "." in name else "").lower()
    mime_l = (mime or "").lower()
    if ext in _IMAGE_EXTENSIONS or mime_l.startswith("image/"):
        return MediaKind.IMAGE
    if ext in _VIDEO_EXTENSIONS or mime_l.startswith("video/"):
        return MediaKind.VIDEO
    return MediaKind.FILE


def media_library_upload_to(instance, filename: str) -> str:
    """Store under library/[store_id/]YYYY/MM/<uuid>.<ext> — store-scoped when known."""
    raw_ext = (filename or "").rsplit(".", 1)
    ext = raw_ext[-1].lower() if len(raw_ext) == 2 else ""
    if ext not in _SAFE_UPLOAD_EXTENSIONS:
        ext = "bin"
    stamp = timezone.now()
    store_id = getattr(instance, "store_id", None)
    prefix = f"library/{store_id}" if store_id else "library"
    return f"{prefix}/{stamp:%Y/%m}/{uuid.uuid4().hex}.{ext}"


class MediaAsset(models.Model):
    """Store-scoped media library — products attach via FK; never share across stores."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    store = models.ForeignKey(
        "Store",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="media_assets",
        db_index=True,
    )
    title = models.CharField(max_length=128, blank=True, default="")
    kind = models.CharField(
        max_length=8,
        choices=MediaKind.choices,
        default=MediaKind.IMAGE,
        db_index=True,
    )
    file = models.FileField(
        upload_to=media_library_upload_to,
        blank=True,
        null=True,
        max_length=512,
    )
    external_url = models.URLField(max_length=512, blank=True, default="")
    sha256 = models.CharField(max_length=64, blank=True, default="", db_index=True)
    mime_type = models.CharField(max_length=100, blank=True, default="")
    size_bytes = models.PositiveBigIntegerField(default=0)
    width = models.PositiveIntegerField(null=True, blank=True)
    height = models.PositiveIntegerField(null=True, blank=True)
    # Width-keyed derivative object keys, e.g. {"96": "library/..._w96.webp"}.
    derivative_keys = models.JSONField(default=dict, blank=True)
    is_validated = models.BooleanField(default=False, db_index=True)
    uploaded_by = models.ForeignKey(
        "User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="uploaded_media_assets",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            # Dedupe only within a store — never reuse another tenant's asset.
            models.UniqueConstraint(
                fields=["store", "sha256"],
                condition=~models.Q(sha256="") & models.Q(store__isnull=False),
                name="core_mediaasset_unique_store_sha256",
            ),
        ]

    def __str__(self) -> str:
        return self.title or self.original_name or str(self.id)

    @property
    def original_name(self) -> str:
        return (self.file.name or "").rsplit("/", 1)[-1] if self.file else ""

    @property
    def url(self) -> str:
        if self.file:
            try:
                return self.file.url
            except ValueError:
                return ""
        return self.external_url or ""

    def compute_metadata(self) -> None:
        if not self.file:
            self.sha256 = ""
            self.size_bytes = 0
            self.mime_type = ""
            self.width = None
            self.height = None
            self.kind = detect_media_kind(self.external_url)
            self.is_validated = bool(self.external_url)
            return

        digest = hashlib.sha256()
        opened = False
        try:
            if hasattr(self.file, "open"):
                self.file.open("rb")
                opened = True
            elif hasattr(self.file, "seek"):
                self.file.seek(0)
            for chunk in self.file.chunks():
                digest.update(chunk)
        finally:
            if hasattr(self.file, "seek"):
                try:
                    self.file.seek(0)
                except (ValueError, OSError):
                    pass
            elif opened and hasattr(self.file, "close"):
                self.file.close()
        self.sha256 = digest.hexdigest()
        self.size_bytes = int(getattr(self.file, "size", 0) or 0)
        guessed, _ = mimetypes.guess_type(self.file.name)
        self.mime_type = guessed or ""
        self.kind = detect_media_kind(self.file.name, self.mime_type)
        self.is_validated = self.size_bytes > 0

    def save(self, *args, **kwargs):
        skip_metadata = kwargs.pop("skip_metadata", False)
        if not skip_metadata and (not self.sha256 or not self.size_bytes):
            if self.file or self.external_url:
                self.compute_metadata()
        if not self.title:
            self.title = (self.original_name or self.external_url or str(self.id))[:128]
        super().save(*args, **kwargs)


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create_user(self, phone: str, password: str | None, **extra_fields):
        if not phone:
            raise ValueError("Phone is required")
        phone = phone.strip()
        user = self.model(phone=phone, **extra_fields)
        user.username = user.username or f"u_{uuid.uuid4().hex[:12]}"
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_user(self, phone: str, password: str | None = None, **extra_fields):
        extra_fields.setdefault("is_platform_admin", False)
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)
        return self._create_user(phone, password, **extra_fields)

    def create_superuser(self, phone: str, password: str | None = None, **extra_fields):
        # Platform admin via Next dashboard — Django staff flags unused (admin disabled).
        extra_fields["is_platform_admin"] = True
        extra_fields["is_staff"] = False
        extra_fields["is_superuser"] = False
        return self._create_user(phone, password, **extra_fields)


class User(AbstractUser):
    """SaaS user. Login via phone. Roles live in StoreMembership / is_platform_admin."""

    class Locale(models.TextChoices):
        EN = "en", "English"
        RU = "ru", "Русский"
        UZ = "uz", "Oʻzbekcha"

    phone = models.CharField(max_length=16, unique=True, db_index=True)
    email = models.EmailField(_("email address"), unique=True, null=True, blank=True)
    locale = models.CharField(max_length=5, choices=Locale.choices, default=Locale.EN)
    timezone = models.CharField(max_length=64, default="UTC")
    photo_url = models.CharField(max_length=512, blank=True, default="")
    photo = models.ForeignKey(
        "MediaAsset",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="profile_users",
    )
    is_platform_admin = models.BooleanField(default=False, db_index=True)

    class OpsRole(models.TextChoices):
        OWNER = "owner", "Owner"
        STARPAY = "starpay", "StarPay"
        BITZ = "bitz", "Bitz"

    ops_role = models.CharField(
        max_length=16,
        choices=OpsRole.choices,
        blank=True,
        default="",
        db_index=True,
    )
    account_frozen = models.BooleanField(default=False)
    # Bumped to sign out every issued token.
    session_version = models.PositiveIntegerField(default=0)
    phone_verified = models.BooleanField(default=False)
    last_seen = models.DateTimeField(null=True, blank=True, db_index=True)
    current_store = models.ForeignKey(
        "Store",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="current_users",
    )

    objects = UserManager()
    USERNAME_FIELD = "phone"
    REQUIRED_FIELDS: list[str] = []

    def save(self, *args, **kwargs):
        if self.email:
            self.email = self.email.strip().lower()
        else:
            self.email = None
        if not self.username:
            self.username = f"u_{uuid.uuid4().hex[:12]}"[:150]
        # Do not sync is_staff/is_superuser from is_platform_admin — Django Admin is off.
        super().save(*args, **kwargs)

    @property
    def is_partner(self) -> bool:
        """StarPay partner: account and credentials are managed in StarPay admin."""
        return self.ops_role == self.OpsRole.STARPAY and not self.is_platform_admin

    @property
    def account_status(self) -> str:
        if not self.is_active:
            return "blocked"
        if self.account_frozen:
            return "frozen"
        return "active"

    def __str__(self) -> str:
        name = " ".join(part for part in (self.first_name, self.last_name) if part).strip()
        return name or self.phone or str(self.pk or "—")


class AuditLog(models.Model):
    """Who called an ops mutation. Orders themselves stay in StarPay and Bitz."""

    actor = models.ForeignKey(User, on_delete=models.PROTECT, related_name="audit_logs")
    project = models.CharField(max_length=16, db_index=True)
    action = models.CharField(max_length=32)
    order_id = models.CharField(max_length=64, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["project", "created_at"], name="core_audit_project_created_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.actor_id} {self.project} {self.action}"


class OpsSharedState(models.Model):
    """Phones and roles chosen in the console. Secrets stay in StarPay and Bitz."""

    id = models.PositiveSmallIntegerField(primary_key=True, default=1)
    accounts = models.JSONField(default=list, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        self.id = 1
        super().save(*args, **kwargs)


class Store(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        FROZEN = "frozen", "Frozen"
        MAINTENANCE = "maintenance", "Maintenance"

    public_id = models.UUIDField(default=uuid.uuid4, unique=True, editable=False, db_index=True)
    name = models.CharField(max_length=128)
    slug = models.SlugField(max_length=140, unique=True, db_index=True)
    description = models.CharField(max_length=200, blank=True, default="")
    notify_telegram = models.CharField(max_length=64, blank=True, default="")
    notify_telegram_id = models.BigIntegerField(null=True, blank=True, db_index=True)
    # Courier delivery (Tashkent only). Free by default; otherwise flat fee in store currency.
    delivery_free = models.BooleanField(default=True)
    delivery_price = models.DecimalField(max_digits=18, decimal_places=2, default=0)
    setup_completed = models.BooleanField(default=False, db_index=True)
    payout_card_encrypted = models.TextField(blank=True, default="")
    payout_card_last4 = models.CharField(max_length=4, blank=True, default="")
    payout_card_brand = models.CharField(max_length=16, blank=True, default="")
    payout_holder_first_name = models.CharField(max_length=64, blank=True, default="")
    payout_holder_last_name = models.CharField(max_length=64, blank=True, default="")
    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.ACTIVE,
        db_index=True,
    )
    currency = models.CharField(max_length=3, default="UZS")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name", "id"]

    def __str__(self) -> str:
        return self.name


class StoreMembership(models.Model):
    class Role(models.TextChoices):
        OWNER = "owner", "Owner"
        MANAGER = "manager", "Manager"
        CUSTOMER = "customer", "Customer"

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="memberships")
    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="memberships")
    role = models.CharField(max_length=16, choices=Role.choices, db_index=True)
    is_active = models.BooleanField(default=True, db_index=True)
    orders_seen_at = models.DateTimeField(null=True, blank=True)
    customers_seen_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "store"], name="core_storemembership_user_store_uniq"),
        ]
        indexes = [
            models.Index(fields=["store", "role"], name="core_sm_store_role_idx"),
            models.Index(fields=["user", "role"], name="core_sm_user_role_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.user_id}:{self.store_id}:{self.role}"


class AppConfig(models.Model):
    singleton_key = models.CharField(max_length=32, default="default", unique=True)
    platform_name = models.CharField(max_length=128, default="Console")
    maintenance_mode = models.BooleanField(default=False)
    config_version = models.PositiveIntegerField(default=1)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "App config"
        verbose_name_plural = "App config"

    def clean(self):
        if AppConfig.objects.exclude(pk=self.pk).exists():
            raise ValidationError(_("Only one app config row is allowed."))

    def __str__(self) -> str:
        return self.platform_name


class Category(models.Model):
    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="categories")
    parent = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="children",
    )
    name = models.CharField(max_length=128)
    slug = models.SlugField(max_length=140)
    description = models.CharField(max_length=1000, blank=True, default="")
    sort_order = models.IntegerField(default=0, db_index=True)
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["sort_order", "name", "id"]
        constraints = [
            models.UniqueConstraint(fields=["store", "slug"], name="core_category_store_slug_uniq"),
            models.UniqueConstraint(
                Lower("name"),
                "store",
                name="core_category_store_name_ci_uniq",
            ),
        ]
        indexes = [
            models.Index(fields=["store", "sort_order"], name="core_category_store_sort_idx"),
        ]

    def __str__(self) -> str:
        return self.name


class Product(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        OUT_OF_STOCK = "out_of_stock", "Out of stock"
        ARCHIVED = "archived", "Archived"

    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="products")
    category = models.ForeignKey(
        Category,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="products",
    )
    name = models.CharField(max_length=200)
    sku = models.CharField(max_length=64)
    price = models.DecimalField(max_digits=18, decimal_places=2)
    stock = models.PositiveIntegerField(default=0)
    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.ACTIVE,
        db_index=True,
    )
    tone = models.CharField(max_length=16, blank=True, default="")
    subtitle = models.CharField(max_length=255, blank=True, default="")
    description = models.TextField(blank=True, default="")
    is_featured = models.BooleanField(default=False, db_index=True)
    cover = models.ForeignKey(
        MediaAsset,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="product_covers",
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "id"]
        constraints = [
            models.UniqueConstraint(fields=["store", "sku"], name="core_product_store_sku_uniq"),
        ]
        indexes = [
            models.Index(fields=["store", "status"], name="core_product_store_status_idx"),
            models.Index(fields=["store", "category"], name="core_product_store_cat_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.name} ({self.sku})"


class StoreCustomer(models.Model):
    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="customers")
    user = models.ForeignKey(
        User,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="store_customers",
    )
    first_name = models.CharField(max_length=128, blank=True, default="")
    last_name = models.CharField(max_length=128, blank=True, default="")
    display_name = models.CharField(max_length=128)
    username = models.CharField(max_length=64, blank=True, default="")
    phone = models.CharField(max_length=16, blank=True, default="")
    phone_verified = models.BooleanField(default=False)
    telegram_id = models.BigIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    last_order_at = models.DateTimeField(null=True, blank=True, db_index=True)
    last_seen_at = models.DateTimeField(null=True, blank=True, db_index=True)
    is_frozen = models.BooleanField(default=False)
    is_blocked = models.BooleanField(default=False)

    class Meta:
        ordering = ["-last_order_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["store", "telegram_id"],
                name="core_storecustomer_store_tg_uniq",
                condition=models.Q(telegram_id__isnull=False),
            ),
        ]
        indexes = [
            models.Index(fields=["store", "last_order_at"], name="core_sc_store_last_order_idx"),
        ]

    def save(self, *args, **kwargs):
        composed = " ".join(
            part for part in ((self.first_name or "").strip(), (self.last_name or "").strip()) if part
        ).strip()
        if composed:
            self.display_name = composed[:128]
        elif not (self.display_name or "").strip():
            self.display_name = "Customer"
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return self.display_name or self.username or str(self.pk)


class CustomerActivity(models.Model):
    class Kind(models.TextChoices):
        ORDER_CREATED = "order_created", "Order created"
        PRODUCT_VIEWED = "product_viewed", "Product viewed"
        CART_ADDED = "cart_added", "Added to cart"
        LOGIN = "login", "Login"
        CATEGORY_VIEWED = "category_viewed", "Category viewed"

    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="customer_activities")
    customer = models.ForeignKey(
        StoreCustomer,
        on_delete=models.CASCADE,
        related_name="activities",
    )
    kind = models.CharField(max_length=32, choices=Kind.choices, db_index=True)
    detail = models.CharField(max_length=256, blank=True, default="")
    created_at = models.DateTimeField(db_index=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(
                fields=["store", "customer", "created_at"],
                name="core_custact_store_cust_at_idx",
            ),
            models.Index(fields=["store", "kind", "created_at"], name="core_custact_kind_at_idx"),
        ]

    def save(self, *args, **kwargs):
        if self.created_at is None:
            from django.utils import timezone

            self.created_at = timezone.now()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.customer_id}:{self.kind}"


class CustomerSession(models.Model):
    class DeviceType(models.TextChoices):
        MOBILE = "mobile", "Mobile"
        DESKTOP = "desktop", "Desktop"
        TABLET = "tablet", "Tablet"
        UNKNOWN = "unknown", "Unknown"

    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="customer_sessions")
    customer = models.ForeignKey(
        StoreCustomer,
        on_delete=models.CASCADE,
        related_name="sessions",
    )
    client_session_id = models.CharField(max_length=64, db_index=True)
    device_label = models.CharField(max_length=128, blank=True, default="")
    device_type = models.CharField(
        max_length=16,
        blank=True,
        default="",
        choices=DeviceType.choices,
    )
    ip_address = models.CharField(max_length=64, blank=True, default="")
    location = models.CharField(max_length=128, blank=True, default="")
    started_at = models.DateTimeField(db_index=True)
    last_active_at = models.DateTimeField(db_index=True)
    ended_at = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        ordering = ["-last_active_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["store", "customer", "client_session_id"],
                name="core_csess_client_uniq",
            ),
        ]
        indexes = [
            models.Index(
                fields=["store", "customer", "-last_active_at"],
                name="core_csess_cust_act_idx",
            ),
            models.Index(
                fields=["store", "customer", "-started_at"],
                name="core_csess_started_idx",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.customer_id}:{self.client_session_id}"


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING_PAYMENT = "pending_payment", "Pending payment"
        PAID = "paid", "Paid"
        NEW = "new", "New"
        CONFIRMED = "confirmed", "Confirmed"
        ASSEMBLING = "assembling", "Assembling"
        DELIVERING = "delivering", "Delivering"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"
        EXPIRED = "expired", "Expired"
        FAILED = "failed", "Failed"

    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="orders")
    customer = models.ForeignKey(StoreCustomer, on_delete=models.PROTECT, related_name="orders")
    number = models.CharField(max_length=32)
    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.NEW,
        db_index=True,
    )
    currency = models.CharField(max_length=3, default="UZS")
    total = models.DecimalField(max_digits=18, decimal_places=2)
    # Frozen at create — survive later customer rename / phone change.
    customer_display_name = models.CharField(max_length=200, blank=True, default="")
    customer_username = models.CharField(max_length=64, blank=True, default="")
    customer_phone = models.CharField(max_length=32, blank=True, default="")
    customer_email = models.CharField(max_length=254, blank=True, default="")
    delivery_method = models.CharField(max_length=64, blank=True, default="")
    delivery_address = models.CharField(max_length=512, blank=True, default="")
    delivery_address_meta = models.JSONField(default=dict, blank=True)
    delivery_cost = models.DecimalField(max_digits=18, decimal_places=2, default=0)
    delivery_cost_unknown = models.BooleanField(default=False)
    delivery_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(fields=["store", "number"], name="core_order_store_number_uniq"),
        ]
        indexes = [
            models.Index(fields=["store", "status", "created_at"], name="core_order_store_status_idx"),
        ]

    def __str__(self) -> str:
        return self.number


class OrderStatusEvent(models.Model):
    """Immutable log of order status transitions (one row per change)."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="status_events")
    status = models.CharField(max_length=16, choices=Order.Status.choices, db_index=True)
    from_status = models.CharField(max_length=16, blank=True, default="")
    comment = models.CharField(max_length=255, blank=True, default="")
    actor_user_id = models.PositiveIntegerField(null=True, blank=True)
    actor_display_name = models.CharField(max_length=200, blank=True, default="")
    actor_role = models.CharField(max_length=32, blank=True, default="")
    created_at = models.DateTimeField(db_index=True)

    class Meta:
        ordering = ["created_at", "id"]
        indexes = [
            models.Index(fields=["order", "created_at"], name="core_ordstatus_order_at_idx"),
        ]

    def save(self, *args, **kwargs):
        if self.created_at is None:
            from django.utils import timezone

            self.created_at = timezone.now()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.order_id}:{self.status}"


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(
        Product,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="order_items",
    )
    # Catalog snapshots — order history must not depend on live Product.
    name = models.CharField(max_length=200)
    sku = models.CharField(max_length=64, blank=True, default="")
    category_name = models.CharField(max_length=120, blank=True, default="")
    category_id_snapshot = models.PositiveIntegerField(null=True, blank=True)
    image_url = models.CharField(max_length=512, blank=True, default="")
    variant_label = models.CharField(max_length=128, blank=True, default="")
    discount_amount = models.DecimalField(max_digits=18, decimal_places=2, default=0)
    quantity = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=18, decimal_places=2)
    line_total = models.DecimalField(max_digits=18, decimal_places=2)
    tone = models.CharField(max_length=16, blank=True, default="")

    class Meta:
        ordering = ["id"]

    def __str__(self) -> str:
        return f"{self.name} x{self.quantity}"


class StoreBot(models.Model):
    store = models.OneToOneField(Store, on_delete=models.CASCADE, related_name="bot")
    display_name = models.CharField(max_length=128, blank=True, default="")
    username = models.CharField(max_length=64, blank=True, default="")
    description = models.TextField(blank=True, default="")
    token_encrypted = models.TextField(blank=True, default="")
    token_last4 = models.CharField(max_length=8, blank=True, default="")
    token_fingerprint = models.CharField(max_length=64, blank=True, default="", db_index=True)
    webhook_secret = models.CharField(max_length=64, blank=True, default="")
    welcome_enabled = models.BooleanField(default=True)
    welcome_message = models.TextField(blank=True, default="")
    is_running = models.BooleanField(default=False)
    webhook_ok = models.BooleanField(default=False)
    profile_ok = models.BooleanField(default=False)
    last_sync_error_code = models.CharField(max_length=64, blank=True, default="")
    last_sync_error_detail = models.TextField(blank=True, default="")
    last_synced_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["token_fingerprint"],
                condition=models.Q(is_running=True) & ~models.Q(token_fingerprint=""),
                name="core_storebot_running_token_fp_uniq",
            ),
        ]

    def __str__(self) -> str:
        return self.display_name or self.username or f"bot:{self.store_id}"


class BotCommand(models.Model):
    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="bot_commands")
    command = models.CharField(max_length=64)
    description = models.CharField(max_length=255, blank=True, default="")
    is_active = models.BooleanField(default=True)
    sort_order = models.IntegerField(default=0)
    usage_count = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "id"]
        constraints = [
            models.UniqueConstraint(fields=["store", "command"], name="core_botcommand_store_cmd_uniq"),
        ]

    def __str__(self) -> str:
        return self.command


class BotBroadcast(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        SCHEDULED = "scheduled", "Scheduled"
        SENDING = "sending", "Sending"
        SENT = "sent", "Sent"
        FAILED = "failed", "Failed"

    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="bot_broadcasts")
    title = models.CharField(max_length=200)
    audience = models.CharField(max_length=128, blank=True, default="")
    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.DRAFT,
        db_index=True,
    )
    delivered_count = models.PositiveIntegerField(default=0)
    audience_count = models.PositiveIntegerField(default=0)
    scheduled_at = models.DateTimeField(null=True, blank=True, db_index=True)
    sent_at = models.DateTimeField(null=True, blank=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return self.title


class UserNotificationPrefs(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="notification_prefs")
    new_order = models.BooleanField(default=True)
    low_stock = models.BooleanField(default=True)
    new_customer = models.BooleanField(default=False)
    broadcast_done = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"prefs:{self.user_id}"


class StoreSubscription(models.Model):
    class PlanCode(models.TextChoices):
        START = "start", "Start"
        BUSINESS = "business", "Business"
        INDIVIDUAL = "individual", "Individual"

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        EXPIRED = "expired", "Expired"
        NONE = "none", "None"

    store = models.OneToOneField(Store, on_delete=models.CASCADE, related_name="subscription")
    plan_code = models.CharField(max_length=16, choices=PlanCode.choices, default=PlanCode.START)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.NONE, db_index=True)
    active_until = models.DateTimeField(null=True, blank=True, db_index=True)
    start_used = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"{self.store_id}:{self.plan_code}:{self.status}"


class Invoice(models.Model):
    class Type(models.TextChoices):
        SUBSCRIPTION = "subscription", "Subscription"

    class Status(models.TextChoices):
        PAID = "paid", "Paid"
        UNPAID = "unpaid", "Unpaid"

    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="invoices")
    date = models.DateField(db_index=True)
    type = models.CharField(max_length=32, choices=Type.choices, default=Type.SUBSCRIPTION)
    reference = models.CharField(max_length=64)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.UNPAID, db_index=True)
    amount = models.DecimalField(max_digits=18, decimal_places=2)
    currency = models.CharField(max_length=3, default="UZS")
    plan_code = models.CharField(max_length=16, blank=True, default="")
    plan_name = models.CharField(max_length=64, blank=True, default="")
    tax_amount = models.DecimalField(max_digits=18, decimal_places=2, default=0)
    discount_amount = models.DecimalField(max_digits=18, decimal_places=2, default=0)
    total_amount = models.DecimalField(max_digits=18, decimal_places=2, default=0)
    payee_name = models.CharField(max_length=200, blank=True, default="")
    payee_details = models.TextField(blank=True, default="")
    payment_method = models.CharField(max_length=16, blank=True, default="")
    provider_ref = models.CharField(max_length=128, blank=True, default="", db_index=True)
    paid_at = models.DateTimeField(null=True, blank=True, db_index=True)
    is_latest = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-date", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["store", "reference"],
                name="core_invoice_store_reference_uniq",
            ),
        ]
        indexes = [
            models.Index(fields=["store", "is_latest"], name="core_invoice_store_latest_idx"),
        ]

    def __str__(self) -> str:
        return self.reference


class Notification(models.Model):
    class Kind(models.TextChoices):
        ORDER = "order", "Order"
        STOCK = "stock", "Stock"
        CUSTOMER = "customer", "Customer"
        BROADCAST = "broadcast", "Broadcast"

    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="notifications")
    user = models.ForeignKey(
        User,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    kind = models.CharField(max_length=16, choices=Kind.choices, db_index=True)
    title = models.CharField(max_length=255)
    title_key = models.CharField(max_length=64, blank=True, default="")
    title_params = models.JSONField(default=dict, blank=True)
    href = models.CharField(max_length=255, blank=True, default="")
    important = models.BooleanField(default=False)
    read_at = models.DateTimeField(null=True, blank=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(fields=["store", "user", "read_at"], name="core_notif_store_user_read_idx"),
        ]

    def __str__(self) -> str:
        return self.title


class StorefrontPayment(models.Model):
    """Checkout payment session — order is created only after settlement."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        SUCCEEDED = "succeeded", "Succeeded"
        CANCELLED = "cancelled", "Cancelled"
        FAILED = "failed", "Failed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="storefront_payments")
    order = models.ForeignKey(
        Order,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="storefront_payments",
    )
    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    amount = models.DecimalField(max_digits=18, decimal_places=2)
    currency = models.CharField(max_length=3, default="UZS")
    method = models.CharField(max_length=16, blank=True, default="")
    provider_ref = models.CharField(max_length=128, blank=True, default="", db_index=True)
    pay_url = models.TextField(blank=True, default="")
    idempotency_key = models.CharField(max_length=128, blank=True, default="", db_index=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["store", "idempotency_key"],
                condition=~models.Q(idempotency_key=""),
                name="core_sfp_store_idem_uniq",
            ),
        ]
        indexes = [
            models.Index(fields=["store", "status", "created_at"], name="core_sfp_store_status_idx"),
            models.Index(fields=["provider_ref"], name="core_sfp_provider_ref_idx"),
        ]

    def __str__(self) -> str:
        return str(self.id)
