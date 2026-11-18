from __future__ import annotations

import uuid

from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models.functions import Lower
from django.utils.translation import gettext_lazy as _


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
    timezone = models.CharField(max_length=64, default="Asia/Tashkent")
    photo_url = models.CharField(max_length=512, blank=True, default="")
    is_platform_admin = models.BooleanField(default=False, db_index=True)
    account_frozen = models.BooleanField(default=False)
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
    def account_status(self) -> str:
        if not self.is_active:
            return "blocked"
        if self.account_frozen:
            return "frozen"
        return "active"

    def __str__(self) -> str:
        name = " ".join(part for part in (self.first_name, self.last_name) if part).strip()
        return name or self.phone or str(self.pk or "—")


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
    setup_completed = models.BooleanField(default=False, db_index=True)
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
    platform_name = models.CharField(max_length=128, default="StoreBox")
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
    name = models.CharField(max_length=128)
    slug = models.SlugField(max_length=140)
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
    display_name = models.CharField(max_length=128)
    username = models.CharField(max_length=64, blank=True, default="")
    phone = models.CharField(max_length=16, blank=True, default="")
    telegram_id = models.BigIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    last_order_at = models.DateTimeField(null=True, blank=True, db_index=True)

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

    def __str__(self) -> str:
        return self.display_name or self.username or str(self.pk)


class Order(models.Model):
    class Status(models.TextChoices):
        PROCESSING = "processing", "Processing"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="orders")
    customer = models.ForeignKey(StoreCustomer, on_delete=models.PROTECT, related_name="orders")
    number = models.CharField(max_length=32)
    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.PROCESSING,
        db_index=True,
    )
    currency = models.CharField(max_length=3, default="UZS")
    total = models.DecimalField(max_digits=18, decimal_places=2)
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


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(
        Product,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="order_items",
    )
    name = models.CharField(max_length=200)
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
    is_latest = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-date", "-id"]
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
