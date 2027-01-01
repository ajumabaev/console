/** Phase 1 API contract — snake_case field-for-field with backend. */

export type ApiErrorBody = {
  detail: string;
  code: string;
};

export type AccountStatus = "active" | "frozen" | "blocked";
export type ShopStatus = "active" | "frozen" | "maintenance";
export type SessionRole = "owner" | "manager" | "platform_admin";
export type MembershipRole = "owner" | "manager" | "customer";
/** Store brief/current role in API payloads (membership or synthetic platform_admin). */
export type StoreRole = MembershipRole | "platform_admin";
export type LocaleCode = "en" | "ru" | "uz";
export type OpsRole = "" | "owner" | "starpay" | "bitz";

export type AuthSessionPayload = {
  v: 1;
  uid: string;
  phone: string | null;
  role: SessionRole;
  account_status: AccountStatus;
  shop_status: ShopStatus;
  platform_maintenance: boolean;
  store_id?: number | null;
  iat: number;
  exp: number;
};

export type AuthUser = {
  id: number;
  phone: string;
  first_name: string;
  last_name: string;
  locale: string;
  is_platform_admin: boolean;
  ops_role?: OpsRole;
  account_status: AccountStatus;
  permissions: string[];
};

export type AuthStore = {
  id: number;
  name: string;
  slug: string;
  status: ShopStatus;
  /** Login/register only return dashboard memberships (owner|manager). */
  role: "owner" | "manager";
};

export type RegisterRequest = {
  first_name: string;
  last_name: string;
  phone: string;
  password: string;
  store_name?: string | null;
  locale?: LocaleCode | null;
};

export type RegisterStartResponse = {
  ok: true;
  phone_masked: string;
  expires_in: number;
  /** Present only in development — never rely on this in production UI. */
  dev_code?: string;
  /** Development without SMS: client may auto-fill/submit after showing OTP UI. */
  auto_accept?: boolean;
};

export type RegisterVerifyRequest = {
  phone: string;
  code: string;
};

export type RegisterResendRequest = {
  phone: string;
};

export type LoginRequest = {
  phone: string;
  password: string;
};

export type AuthSuccessResponse = {
  user: AuthUser;
  store: AuthStore | null;
  session: AuthSessionPayload;
};

export type OkResponse = {
  ok: true;
};

export type SessionResponse = {
  authenticated: boolean;
  session: AuthSessionPayload | null;
};

export type MeStoreSummary = {
  id: number;
  name: string;
  slug: string;
  status: ShopStatus;
  role: StoreRole;
};

/** Current store on shell — no currency (settings/detail only). */
export type MeShellStore = MeStoreSummary;

export type MeStore = MeStoreSummary & {
  currency: string;
  description?: string;
};

export type PlanCode = "start" | "business" | "individual";
export type PlanStatus = "none" | "active" | "expired";

export type MePlan = {
  code: PlanCode | null;
  status: PlanStatus;
  active_until: string | null;
  start_eligible: boolean;
};

export type NavBadges = {
  orders: number;
  customers: number;
};

export type PaymentMethodBrand = "humo" | "uzcard" | "unknown";

/** Safe payment method surface — never includes full PAN. */
export type PaymentMethodPublic = {
  last4: string;
  holder_first_name: string;
  holder_last_name: string;
  brand: PaymentMethodBrand;
};

export type PaymentMethodRevealResponse = {
  card_number: string;
};

export type StoreDeliverySettings = {
  free: boolean;
  /** Whole UZS amount as decimal string (e.g. "25000.00"). */
  price: string;
};

export type MarketSetup = {
  required: boolean;
  store_name: string;
  description: string;
  bot_username: string;
  has_token: boolean;
  /** False until start_bot succeeds — gate must not skip to payment on token alone. */
  bot_running: boolean;
  has_payment_method: boolean;
  payment_method: PaymentMethodPublic | null;
  notify_telegram: string;
  notify_telegram_id?: number | null;
  /** Courier delivery (Tashkent). Defaults to free when omitted by older payloads. */
  delivery?: StoreDeliverySettings;
};

export type StoreDeliveryPutRequest = {
  free: boolean;
  price: string;
};

export type StoreDeliveryPutResponse = {
  delivery: StoreDeliverySettings;
  market_setup: MarketSetup;
};

export type StoreSetupRequest = {
  name: string;
  description?: string;
  bot_token?: string;
  bot_username: string;
};

export type PaymentMethodPutRequest = {
  card_number: string;
  holder_first_name: string;
  holder_last_name: string;
};

export type PaymentMethodPutResponse = {
  has_payment_method: boolean;
  payment_method: PaymentMethodPublic;
  market_setup: MarketSetup;
};

export type StoreNotifyPatchRequest = {
  notify_telegram: string;
};

export type StoreNotifyPatchResponse = {
  notify_telegram: string;
  notify_telegram_id?: number | null;
  verified: boolean;
};

export type StoreNotifyVerifyRequest = {
  notify_telegram: string;
};

export type StoreNotifyVerifyResponse = {
  ok: true;
  notify_telegram: string;
  notify_telegram_id?: number;
  verified: true;
  customer_id?: number;
};

export type NotificationPrefs = {
  new_order: boolean;
  low_stock: boolean;
  new_customer: boolean;
  broadcast_done: boolean;
};

/**
 * GET /api/me?view=shell — layout / nav / switcher.
 * Prefer GET /api/stores for the store list; `stores` may be omitted.
 */
export type MeShellResponse = {
  id: number;
  phone: string;
  first_name: string;
  last_name: string;
  locale: string;
  timezone: string;
  is_platform_admin: boolean;
  ops_role?: OpsRole;
  account_status: AccountStatus;
  permissions: string[];
  current_store: MeShellStore | null;
  stores?: MeStoreSummary[];
  plan: MePlan | null;
  nav_badges: NavBadges;
  market_setup: MarketSetup;
  photo_url?: string;
};

/** GET /api/me?view=settings — account / store settings screen (no store list). */
export type MeSettingsResponse = {
  id: number;
  phone: string;
  email: string | null;
  first_name: string;
  last_name: string;
  locale: string;
  timezone: string;
  is_platform_admin: boolean;
  ops_role?: OpsRole;
  account_status: AccountStatus;
  permissions: string[];
  current_store: MeStore | null;
  photo_url: string;
  notification_prefs: NotificationPrefs;
  plan: MePlan | null;
  nav_badges: NavBadges;
  market_setup: MarketSetup;
};

export type MePatchRequest = {
  first_name?: string;
  last_name?: string;
  photo_url?: string;
  /** Preferred: MediaAsset id from POST /api/media (same as product covers). */
  photo_media_id?: string | null;
  locale?: string;
  timezone?: string;
};

export type NotificationPrefsPatchRequest = {
  new_order?: boolean;
  low_stock?: boolean;
  new_customer?: boolean;
  broadcast_done?: boolean;
};

export type CurrentStorePatchRequest = {
  name?: string;
  description?: string;
};

export type NavSeenRequest = {
  section: "orders" | "customers";
};

export type NavSeenResponse = {
  ok: boolean;
  nav_badges: NavBadges;
};

export type NotificationKind = "order" | "stock" | "customer" | "broadcast";

export type NotificationListItem = {
  id: number;
  kind: NotificationKind;
  title: string;
  /** i18n key for localized title templates (optional until backend ships it). */
  title_key?: string;
  title_params?: Record<string, string | number>;
  created_at: string;
  read_at: string | null;
  important: boolean;
  href: string;
};

export type BillingInvoiceStatus = "paid" | "unpaid";

export type BillingInvoice = {
  id: number;
  date: string;
  type: string;
  reference: string;
  status: BillingInvoiceStatus;
  amount: string;
  currency: string;
  /** Snapshotted plan code; null on legacy rows. */
  plan_code: string | null;
  plan_name: string | null;
  tax_amount: string;
  discount_amount: string;
  total_amount: string;
  payee_name: string | null;
  payee_details: string | null;
  payment_method?: string | null;
  paid_at?: string | null;
  is_latest: boolean;
  created_at?: string;
};

export type SelectPlanRequest = {
  plan_code: PlanCode;
  /** Required for paid plans (Business): click | payme via inPAY. */
  method?: "click" | "payme";
};

export type SelectPlanResponse = {
  plan: MePlan;
  pay_url: string | null;
  invoice_id: number | null;
  already_paid?: boolean;
  invoice?: BillingInvoice | null;
};

export type BillingInvoiceStatusResponse = {
  invoice: BillingInvoice;
  plan: MePlan;
  paid: boolean;
};

/** @deprecated Prefer MeShellResponse | MeSettingsResponse by view. */
export type MeResponse = MeSettingsResponse;

export type StoresListResponse = {
  items: MeStoreSummary[];
};

export type StoreSelectRequest = {
  store_id: number;
};

export type StoreSelectResponse = {
  current_store: MeStore;
  session: AuthSessionPayload;
  permissions: string[];
};

export type PublicConfigResponse = {
  platform_name: string;
  maintenance_mode: boolean;
  config_version: number;
};

/** GET /api/public/store/{slug} — public multi-tenant storefront. */
export type PublicStoreInfo = {
  public_id: string;
  slug: string;
  name: string;
  description: string;
  currency: string;
  status: ShopStatus;
};

export type PublicStoreCategory = {
  id: number;
  name: string;
  slug: string;
  sort_order: number;
};

export type PublicStoreProduct = {
  id: number;
  name: string;
  sku: string;
  category_id: number | null;
  category_name: string | null;
  price: string;
  stock: number;
  status: ProductStatus;
  tone: string | null;
};

export type PublicStoreResponse = {
  store: PublicStoreInfo;
  categories: PublicStoreCategory[];
  products: PublicStoreProduct[];
};

/** GET /api/public/store/{slug}/products/{id} */
export type PublicStoreProductDetail = PublicStoreProduct & {
  currency: string;
  store: {
    slug: string;
    name: string;
    public_id: string;
  };
};

/** GET /api/public/store/{slug}/products */
export type PublicStoreProductsResponse = ListEnvelope<PublicStoreProduct>;

export type PublicStoreOrderCustomer = {
  display_name: string;
  phone: string;
  telegram_id: number | null;
};

export type PublicStoreOrderLine = {
  product_id: number;
  name: string;
  quantity: number;
  unit_price: string;
  line_total: string;
  tone: string | null;
};

/** POST place order + GET order detail */
export type PublicStoreOrderDetail = {
  id: number;
  number: string;
  status: OrderStatus;
  currency: string;
  total: string;
  created_at: string;
  customer: PublicStoreOrderCustomer;
  items: PublicStoreOrderLine[];
};

export type PublicStoreOrderListProduct = {
  name: string;
  qty: number;
  tone: string | null;
};

export type PublicStoreOrderListItem = {
  id: number;
  number: string;
  status: OrderStatus;
  total: string;
  currency: string;
  created_at: string;
  products: PublicStoreOrderListProduct[];
};

export type PublicStoreOrdersListResponse = {
  items: PublicStoreOrderListItem[];
};

export type PublicStorePlaceOrderItem = {
  product_id: number;
  quantity: number;
};

export type PublicStorePlaceOrderRequest = {
  customer: {
    display_name: string;
    phone: string;
    telegram_id: number | null;
  };
  items: PublicStorePlaceOrderItem[];
  telegram_init_data: string | null;
};

export type HealthResponse = {
  status: string;
  service: string;
};

/** Shared list envelope (Phase2–5). */
export type ListEnvelope<T> = {
  items: T[];
  total: number;
  page: number;
  page_size: number;
};

export type NotificationsListResponse = ListEnvelope<NotificationListItem> & {
  unread_count: number;
};

export type BillingSummaryResponse = {
  plan: MePlan;
  invoices: BillingInvoice[];
};

export type ProductStatus = "active" | "out_of_stock" | "archived";
export type OrderStatus =
  | "new"
  | "confirmed"
  | "assembling"
  | "delivering"
  | "completed"
  | "cancelled";
export type CustomerStatus = "active" | "frozen" | "blocked";
export type AnalyticsPeriod = "7d" | "30d" | "90d";
export type OverviewPeriod = AnalyticsPeriod;
export type OrdersPeriod = AnalyticsPeriod | "all";

export type CategoryListItem = {
  id: number;
  name: string;
  products_count: number;
  is_active: boolean;
  sort_order: number;
  parent_id?: number | null;
};

export type CategoryDetail = CategoryListItem & {
  slug: string;
  description?: string;
  created_at: string;
  updated_at: string;
};

export type CategoryCreateRequest = {
  name: string;
  is_active?: boolean;
  sort_order?: number | null;
  description?: string | null;
  parent_id?: number | null;
};

export type CategoryPatchRequest = {
  name?: string;
  is_active?: boolean;
  sort_order?: number | null;
  description?: string | null;
  parent_id?: number | null;
};

export type CategoryDeleteResponse = {
  ok: true;
};

export type CategoriesListResponse = ListEnvelope<CategoryListItem>;

export type ProductListItem = {
  id: number;
  name: string;
  sku: string;
  category_id: number | null;
  category_name: string | null;
  price: string;
  stock: number;
  status: ProductStatus;
  tone: string | null;
  subtitle?: string;
  description?: string;
  is_featured?: boolean;
  cover_url: string | null;
  cover_variants?: Record<string, string> | null;
};

export type ProductDetail = ProductListItem & {
  created_at: string;
  updated_at: string;
};

export type MediaAssetResponse = {
  id: string;
  url: string;
  variants?: Record<string, string>;
};

export type ProductCreateRequest = {
  name: string;
  sku: string;
  category_id?: number | null;
  price: string;
  stock?: number;
  status?: ProductStatus | null;
  tone?: string | null;
  subtitle?: string | null;
  description?: string | null;
  is_featured?: boolean | null;
  cover_media_id?: string | null;
};

export type ProductPatchRequest = {
  name?: string;
  sku?: string;
  category_id?: number | null;
  price?: string;
  stock?: number;
  status?: ProductStatus | null;
  tone?: string | null;
  subtitle?: string | null;
  description?: string | null;
  is_featured?: boolean | null;
  cover_media_id?: string | null;
};

export type ProductDeleteResponse = {
  ok: true;
};

export type ProductTabsCounts = {
  all: number;
  in_stock: number;
  out_of_stock: number;
  archived: number;
};

export type ProductsListResponse = ListEnvelope<ProductListItem> & {
  tabs: ProductTabsCounts;
};

export type OrderProductPreview = {
  name: string;
  qty: number;
  tone: string | null;
  image_url: string | null;
  /** Derived WebP sizes (may 404 for legacy masters — client falls back to `image_url`). */
  image_variants?: Record<string, string> | null;
};

export type OrderListItem = {
  id: number;
  number: string;
  customer_name: string;
  customer_username: string;
  total: string;
  status: OrderStatus;
  created_at: string;
  products: OrderProductPreview[];
};

export type OrderDetailCustomer = {
  id: number;
  display_name: string;
  username: string;
  phone: string | null;
  email: string | null;
};

export type OrderDeliveryAddressDetails = {
  line1?: string | null;
  city?: string | null;
  label?: string | null;
  apartment?: string | null;
  entrance?: string | null;
  floor?: string | null;
  intercom_code?: string | null;
  courier_comment?: string | null;
  lat?: number | null;
  lng?: number | null;
};

export type OrderDetailDelivery = {
  method: string | null;
  address: string | null;
  address_details?: OrderDeliveryAddressDetails | null;
  map_url?: string | null;
  /** Money string; may be "0". */
  cost: string;
  /** True when courier fee is not finalized yet. */
  cost_unknown?: boolean;
  /** ISO date (YYYY-MM-DD) or null. */
  date: string | null;
};

export type OrderDeliveryPatchRequest = {
  mode: "free" | "fixed" | "unknown";
  price?: string;
};

export type OrderDetailItem = {
  id: number;
  product_id: number | null;
  name: string;
  /** Snapshotted at order create; null only on legacy rows without backfill. */
  sku: string | null;
  category_id: number | null;
  image_url: string | null;
  image_variants?: Record<string, string> | null;
  /** Blank → null from API. */
  variant_label: string | null;
  discount_amount: string;
  quantity: number;
  unit_price: string;
  line_total: string;
  tone: string | null;
};

export type OrderStatusEventActor = {
  user_id: number | null;
  display_name: string | null;
  role: string | null;
};

export type OrderStatusEvent = {
  /** Previous status; null/blank on first event or legacy rows. */
  from_status: string | null;
  status: OrderStatus;
  at: string;
  comment: string | null;
  actor: OrderStatusEventActor | null;
};

export type OrderDetailPayment = {
  status: string;
  method: string | null;
  amount: string;
  currency: string;
  paid_at: string;
  reference: string;
  has_receipt: boolean;
  /** False for PDF and other non-image receipts (dashboard shows download). */
  receipt_previewable?: boolean;
};

export type OrderDetail = {
  id: number;
  number: string;
  status: OrderStatus;
  currency: string;
  total: string;
  created_at: string;
  updated_at: string;
  customer: OrderDetailCustomer;
  delivery: OrderDetailDelivery;
  items: OrderDetailItem[];
  /** Chronological status transitions; empty on legacy cached payloads. */
  status_events?: OrderStatusEvent[];
  payment?: OrderDetailPayment | null;
};

export type OrdersListResponse = ListEnvelope<OrderListItem>;

export type OrderStatusPatchRequest = {
  status: OrderStatus;
  comment?: string | null;
};

export type CustomerPresence = {
  online: boolean;
  last_seen_at: string | null;
};

export type CustomerListItem = {
  id: number;
  display_name: string;
  username: string;
  orders_count: number;
  total_spent: string;
  last_order_at: string | null;
  created_at: string;
  status: CustomerStatus;
  is_frozen?: boolean;
  is_blocked?: boolean;
  presence: CustomerPresence;
};

export type CustomerLastSession = {
  device_label: string;
  location: string;
  started_at: string;
};

export type CustomerDetail = {
  id: number;
  first_name: string;
  last_name: string;
  /** Empty string when unset (backend never returns null). */
  username: string;
  display_name: string;
  photo_url?: string;
  phone: string | null;
  telegram_id: number | null;
  orders_count: number;
  total_spent: string;
  last_order_at: string | null;
  status: CustomerStatus;
  created_at: string;
  is_frozen?: boolean;
  is_blocked?: boolean;
  presence?: CustomerPresence;
  last_session?: CustomerLastSession | null;
};

export type CustomerSessionItem = {
  id: number;
  client_session_id: string;
  device_label: string;
  device_type: string;
  ip_address: string;
  location: string;
  started_at: string;
  last_active_at: string;
  ended_at: string | null;
  active: boolean;
};

export type CustomerSessionsListResponse = ListEnvelope<CustomerSessionItem>;

export type CustomerPatchRequest = {
  first_name?: string;
  last_name?: string;
  /** Empty string clears username; omit to leave unchanged. */
  username?: string;
  is_frozen?: boolean;
  is_blocked?: boolean;
};

export type CustomersListResponse = ListEnvelope<CustomerListItem>;

export type CustomerActivityKind =
  | "order_created"
  | "order_viewed"
  | "product_viewed"
  | "checkout"
  | "login"
  | "category_viewed"
  | "page_viewed";

export type CustomerActivityItem = {
  id: number;
  kind: CustomerActivityKind;
  detail: string;
  created_at: string;
};

export type CustomerActivityListResponse = ListEnvelope<CustomerActivityItem>;

export type OverviewMetrics = {
  orders_count: number;
  orders_delta_pct: string;
  revenue: string;
  revenue_delta_pct: string;
  customers_count: number;
  customers_delta_pct: string;
  visitors_count: number;
  visitors_delta_pct: string;
};

export type OverviewSalesChart = {
  labels: string[];
  values: string[];
};

export type OverviewBotSummary = {
  is_running: boolean;
  username: string | null;
};

export type OverviewConversionFunnelBar = {
  key: "visitors" | "viewed" | "cart" | "ordered" | "completed";
  percent: number;
  count?: number;
};

export type OverviewResponse = {
  metrics: OverviewMetrics;
  sales_chart: OverviewSalesChart;
  recent_orders: OrderListItem[];
  bot: OverviewBotSummary;
  conversion_pct: string;
  conversion_delta_pct?: string;
  conversion_funnel?: OverviewConversionFunnelBar[];
  conversion_clients_total?: number;
};

export type BotStats = {
  messages_7d: number;
  users_7d: number;
  orders_7d: number;
};

export type BotTelegramSyncStatus = "ok" | "pending" | "error";

/** Telegram sync block on GET/PATCH /api/bot and POST start|stop. */
export type BotTelegramStatus = {
  sync_status: BotTelegramSyncStatus;
  webhook_ok: boolean;
  profile_ok: boolean;
  username: string | null;
  last_error_code: string | null;
  last_error_detail: string | null;
  synced_at: string | null;
};

export type BotResponse = {
  display_name: string;
  username: string;
  description: string;
  token_masked: string;
  token_last4: string;
  has_token: boolean;
  welcome_enabled: boolean;
  welcome_message: string;
  is_running: boolean;
  stats: BotStats;
  /** Present after backend rollout; null while unset. */
  telegram: BotTelegramStatus | null;
};

export type BotPatchRequest = {
  display_name?: string;
  description?: string;
  token?: string;
  welcome_enabled?: boolean;
  welcome_message?: string;
};

/** POST /api/bot/start|stop — full bot payload including telegram. */
export type BotRunResponse = BotResponse;

export type BotTokenRevealResponse = {
  token: string;
};

export type BotCommandListItem = {
  id: number;
  command: string;
  description: string;
  is_active: boolean;
  usage_count: number;
};

export type BotCommandsListResponse = {
  items: BotCommandListItem[];
  total: number;
};

export type BotBroadcastStatus =
  | "draft"
  | "scheduled"
  | "sending"
  | "sent"
  | "failed";

export type BotBroadcastListItem = {
  id: number;
  title: string;
  audience: string;
  status: BotBroadcastStatus;
  delivered_count: number;
  audience_count: number;
  delivered: string;
  at: string | null;
};

export type BotBroadcastsListResponse = {
  items: BotBroadcastListItem[];
  total: number;
};

export type BotEventKind = "order" | "customer" | "broadcast";

export type BotEventListItem = {
  id: string;
  kind: BotEventKind;
  ref: string;
  at: string | null;
};

export type BotEventsListResponse = {
  items: BotEventListItem[];
  total: number;
};

export type BotActivityChartSeries = {
  labels: string[];
  values: number[];
};

export type BotActivityChartsResponse = {
  period: string;
  charts: {
    messages: BotActivityChartSeries;
    users: BotActivityChartSeries;
    orders: BotActivityChartSeries;
  };
};

export type AnalyticsKpi = {
  key: string;
  value: string;
  delta: string;
  amount?: boolean;
};

export type AnalyticsDynamics = {
  value: string;
  delta: string;
  labels: string[];
  series: string[];
};

export type AnalyticsCategorySlice = {
  label: string;
  percent: number;
  tone?: string;
};

export type AnalyticsTopProduct = {
  id?: number;
  name: string;
  qty: number;
  revenue: string;
  tone: string | null;
  cover_url?: string | null;
  cover_variants?: Record<string, string> | null;
};

export type AnalyticsOverviewResponse = {
  kpis: AnalyticsKpi[];
  dynamics: AnalyticsDynamics;
  growth_pct: string;
  repeat_pct: string;
  conversion_pct: string;
  categories: AnalyticsCategorySlice[];
  top_products: AnalyticsTopProduct[];
};

export type AnalyticsSalesStatus = {
  key: OrderStatus;
  percent: number;
};

export type AnalyticsSalesResponse = {
  kpis: AnalyticsKpi[];
  dynamics: AnalyticsDynamics;
  statuses: AnalyticsSalesStatus[];
  statuses_total?: number;
  recent_orders: OrderListItem[];
};

export type AnalyticsProductTableRow = {
  id?: number;
  name: string;
  sku?: string;
  sold?: number;
  revenue?: string;
  stock?: number;
  tone?: string | null;
  cover_url?: string | null;
  cover_variants?: Record<string, string> | null;
};

export type AnalyticsProductsResponse = {
  kpis: AnalyticsKpi[];
  dynamics?: AnalyticsDynamics;
  categories: AnalyticsCategorySlice[];
  categories_total?: number;
  top: Array<{
    id?: number;
    name: string;
    sold: number;
    tone: string | null;
    cover_url?: string | null;
    cover_variants?: Record<string, string> | null;
  }>;
  table_rows: AnalyticsProductTableRow[];
};

export type AnalyticsCustomerTypeSlice = {
  key: "new" | "active" | "frozen" | "blocked" | string;
  percent: number;
  tone?: string;
};

export type AnalyticsTopCustomer = {
  id?: number;
  name: string;
  initials: string;
  tone: string | null;
  orders: number;
  spent: string;
  avg: string;
};

export type AnalyticsCustomersResponse = {
  kpis: AnalyticsKpi[];
  series: {
    labels: string[];
    values: number[];
  };
  dynamics?: AnalyticsDynamics;
  types?: AnalyticsCustomerTypeSlice[];
  top_customers?: AnalyticsTopCustomer[];
};
