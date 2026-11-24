"use client";

import { ApiError, apiFetch, apiFetchBlob } from "@/lib/api-client";
import { reportingTimezoneQuery } from "@/lib/reporting-timezone";
import type {
  AnalyticsCustomersResponse,
  AnalyticsOverviewResponse,
  AnalyticsProductsResponse,
  AnalyticsSalesResponse,
  BillingInvoiceStatusResponse,
  BillingSummaryResponse,
  SelectPlanRequest,
  SelectPlanResponse,
  BotActivityChartsResponse,
  BotBroadcastsListResponse,
  BotEventsListResponse,
  BotCommandsListResponse,
  BotPatchRequest,
  BotResponse,
  BotRunResponse,
  BotTokenRevealResponse,
  CategoriesListResponse,
  CategoryCreateRequest,
  CategoryDeleteResponse,
  CategoryDetail,
  CategoryPatchRequest,
  CurrentStorePatchRequest,
  CustomerActivityListResponse,
  CustomerDetail,
  CustomerPatchRequest,
  CustomerSessionsListResponse,
  CustomersListResponse,
  MePatchRequest,
  MePlan,
  MeSettingsResponse,
  MeShellResponse,
  MeStore,
  NavBadges,
  NavSeenRequest,
  NavSeenResponse,
  NotificationListItem,
  NotificationPrefs,
  NotificationPrefsPatchRequest,
  NotificationsListResponse,
  OrderDetail,
  OrderDeliveryPatchRequest,
  OrderStatusPatchRequest,
  OrdersListResponse,
  OverviewPeriod,
  OverviewResponse,
  MediaAssetResponse,
  ProductCreateRequest,
  ProductDeleteResponse,
  ProductDetail,
  ProductPatchRequest,
  ProductsListResponse,
  PublicConfigResponse,
  MarketSetup,
  PaymentMethodPutRequest,
  PaymentMethodRevealResponse,
  StoreDeliveryPutRequest,
  StoreDeliveryPutResponse,
  PaymentMethodPutResponse,
  StoreNotifyPatchRequest,
  StoreNotifyPatchResponse,
  StoreNotifyVerifyRequest,
  StoreNotifyVerifyResponse,
  StoreSelectRequest,
  StoreSelectResponse,
  StoreSetupRequest,
  StoresListResponse,
} from "@/types/api";

export function fetchMeShell(): Promise<MeShellResponse> {
  return apiFetch<MeShellResponse>("/api/me?view=shell");
}

export function fetchMeSettings(): Promise<MeSettingsResponse> {
  return apiFetch<MeSettingsResponse>("/api/me?view=settings");
}

export function patchMe(body: MePatchRequest): Promise<MeSettingsResponse> {
  return apiFetch<MeSettingsResponse>("/api/me", { method: "PATCH", body });
}

export function changePassword(body: {
  current_password: string;
  new_password: string;
}): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>("/api/me/password", {
    method: "POST",
    body,
  });
}

export function patchNotificationPrefs(
  body: NotificationPrefsPatchRequest,
): Promise<NotificationPrefs> {
  return apiFetch<NotificationPrefs>("/api/me/notification-prefs", {
    method: "PATCH",
    body,
  });
}

export function patchCurrentStore(
  body: CurrentStorePatchRequest,
): Promise<MeStore> {
  return apiFetch<MeStore>("/api/stores/current", {
    method: "PATCH",
    body,
  });
}

export function completeStoreSetup(
  body: StoreSetupRequest,
): Promise<MarketSetup> {
  return apiFetch<MarketSetup>("/api/stores/setup", {
    method: "POST",
    body,
  });
}

export function putPaymentMethod(
  body: PaymentMethodPutRequest,
): Promise<PaymentMethodPutResponse> {
  return apiFetch<PaymentMethodPutResponse>("/api/stores/payment-method", {
    method: "PUT",
    body,
  });
}

export function revealPaymentMethod(): Promise<PaymentMethodRevealResponse> {
  return apiFetch<PaymentMethodRevealResponse>(
    "/api/stores/payment-method/reveal",
    { method: "POST", body: {} },
  );
}

export function putStoreDelivery(
  body: StoreDeliveryPutRequest,
): Promise<StoreDeliveryPutResponse> {
  return apiFetch<StoreDeliveryPutResponse>("/api/stores/delivery", {
    method: "PUT",
    body,
  });
}

export function patchStoreNotify(
  body: StoreNotifyPatchRequest,
): Promise<StoreNotifyPatchResponse> {
  return apiFetch<StoreNotifyPatchResponse>("/api/stores/notify", {
    method: "PATCH",
    body,
  });
}

export function verifyStoreNotify(
  body: StoreNotifyVerifyRequest,
): Promise<StoreNotifyVerifyResponse> {
  return apiFetch<StoreNotifyVerifyResponse>("/api/stores/notify/verify", {
    method: "POST",
    body,
  });
}

function isNavBadges(value: unknown): value is NavBadges {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.orders === "number" && typeof record.customers === "number";
}

/** POST /api/me/nav-seen — backend may return badges directly or `{ok, nav_badges}`. */
export async function postNavSeen(
  body: NavSeenRequest,
): Promise<NavSeenResponse> {
  const data = await apiFetch<NavBadges | NavSeenResponse>("/api/me/nav-seen", {
    method: "POST",
    body,
  });
  if ("nav_badges" in data && isNavBadges(data.nav_badges)) {
    return { ok: "ok" in data ? Boolean(data.ok) : true, nav_badges: data.nav_badges };
  }
  if (isNavBadges(data)) {
    return { ok: true, nav_badges: data };
  }
  return { ok: true, nav_badges: { orders: 0, customers: 0 } };
}

export function fetchNotifications(
  query?: Record<string, string | number | undefined>,
): Promise<NotificationsListResponse> {
  const qs = buildQuery({ page: 1, page_size: 20, ...query });
  return fetchOrEmptyList(
    () => apiFetch<NotificationsListResponse>(`/api/notifications${qs}`),
    { ...emptyList(20), unread_count: 0 },
  );
}

export function markNotificationRead(
  id: number,
): Promise<NotificationListItem> {
  return apiFetch<NotificationListItem>(`/api/notifications/${id}/read`, {
    method: "POST",
    body: {},
  });
}

export function markAllNotificationsRead(): Promise<{ ok: true; updated?: number }> {
  return apiFetch<{ ok: true; updated?: number }>("/api/notifications/read-all", {
    method: "POST",
    body: {},
  });
}

export function fetchBillingSummary(): Promise<BillingSummaryResponse> {
  return apiFetch<BillingSummaryResponse>("/api/billing/summary");
}

export function selectBillingPlan(body: SelectPlanRequest): Promise<SelectPlanResponse> {
  return apiFetch<SelectPlanResponse>("/api/billing/select-plan", {
    method: "POST",
    body,
  });
}

export function fetchBillingInvoiceStatus(
  invoiceId: number,
): Promise<BillingInvoiceStatusResponse> {
  return apiFetch<BillingInvoiceStatusResponse>(
    `/api/billing/invoices/${invoiceId}/status`,
  );
}

export function billingInvoiceReceiptUrl(invoiceId: number): string {
  return `/api/billing/invoices/${invoiceId}/receipt`;
}

export function orderPaymentReceiptApiPath(orderId: number): string {
  return `/api/orders/${orderId}/payment/receipt`;
}

async function blobToDisplayDataUrl(blob: Blob): Promise<string> {
  if (typeof createImageBitmap !== "undefined") {
    try {
      const bitmap = await createImageBitmap(blob);
      bitmap.close();
    } catch {
      throw new ApiError(
        "Could not load payment receipt",
        "RECEIPT_NOT_FOUND",
        404,
      );
    }
  }
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === "string" && result.startsWith("data:image/")) {
        resolve(result);
        return;
      }
      reject(
        new ApiError("Could not load payment receipt", "RECEIPT_NOT_FOUND", 404),
      );
    };
    reader.onerror = () =>
      reject(
        new ApiError("Could not load payment receipt", "RECEIPT_NOT_FOUND", 404),
      );
    reader.readAsDataURL(blob);
  });
}

/** Authenticated payment receipt — data URL for stable <img> (no blob revoke races). */
export async function fetchOrderPaymentReceiptObjectUrl(
  orderId: number,
): Promise<string> {
  const path = orderPaymentReceiptApiPath(orderId);
  const blob = await apiFetchBlob(path);
  return blobToDisplayDataUrl(blob);
}

export async function downloadOrderPaymentReceipt(orderId: number): Promise<void> {
  const path = orderPaymentReceiptApiPath(orderId);
  const blob = await apiFetchBlob(path);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  const ext =
    blob.type === "application/pdf"
      ? "pdf"
      : blob.type === "image/png"
        ? "png"
        : blob.type === "image/webp"
          ? "webp"
          : "jpg";
  anchor.download = `receipt-${orderId}.${ext}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/** Authenticated receipt download (HTML attachment from billing API). */
export async function downloadBillingInvoiceReceipt(
  invoiceId: number,
  filenameHint?: string,
): Promise<void> {
  const path = billingInvoiceReceiptUrl(invoiceId);
  const doFetch = () =>
    fetch(path, {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: { Accept: "text/html,application/octet-stream,*/*" },
    });

  let res = await doFetch();
  if (res.status === 401) {
    // Soft refresh then retry once (same pattern as apiFetch).
    try {
      await fetch("/api/auth/refresh", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
      });
    } catch {
      /* ignore */
    }
    res = await doFetch();
  }
  if (!res.ok) {
    throw new ApiError("Could not download receipt", "RECEIPT_DOWNLOAD_FAILED", res.status);
  }
  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") || "";
  const matched = /filename="?([^";]+)"?/i.exec(disposition);
  const filename =
    (matched?.[1] || "").trim() ||
    (filenameHint || "").trim() ||
    `invoice-${invoiceId}.html`;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function fetchStoresList(): Promise<StoresListResponse> {
  return apiFetch<StoresListResponse>("/api/stores");
}

export function selectStore(
  body: StoreSelectRequest,
): Promise<StoreSelectResponse> {
  return apiFetch<StoreSelectResponse>("/api/stores/select", {
    method: "POST",
    body,
  });
}

export function fetchPublicConfig(): Promise<PublicConfigResponse> {
  return apiFetch<PublicConfigResponse>("/api/public/config");
}

function isNotFound(err: unknown): boolean {
  return (
    err instanceof ApiError &&
    (err.status === 404 ||
      err.code === "NOT_FOUND" ||
      err.code === "HTTP_404")
  );
}

/** Soft-fail 404 → empty list so dashboard paints empty state, not error. */
export async function fetchOrEmptyList<T>(
  fetcher: () => Promise<T>,
  empty: T,
): Promise<T> {
  try {
    return await fetcher();
  } catch (err) {
    if (isNotFound(err)) return empty;
    throw err;
  }
}

function emptyList(pageSize = 20): {
  items: never[];
  total: number;
  page: number;
  page_size: number;
} {
  return { items: [], total: 0, page: 1, page_size: pageSize };
}

export function fetchProductsList(
  query?: Record<string, string | number | undefined>,
): Promise<ProductsListResponse> {
  const qs = buildQuery({ page: 1, page_size: 100, ...query });
  return fetchOrEmptyList(
    () => apiFetch<ProductsListResponse>(`/api/products${qs}`),
    {
      ...emptyList(100),
      tabs: { all: 0, in_stock: 0, out_of_stock: 0, archived: 0 },
    },
  );
}

export function uploadMedia(file: File): Promise<MediaAssetResponse> {
  const body = new FormData();
  body.append("file", file);
  return apiFetch<MediaAssetResponse>("/api/media", { method: "POST", body });
}

/** Product cover uploads — server center-crops to 1:1. */
export function uploadProductMedia(file: File): Promise<MediaAssetResponse> {
  const body = new FormData();
  body.append("file", file);
  return apiFetch<MediaAssetResponse>("/api/media?scope=product_cover", {
    method: "POST",
    body,
  });
}

export function createProduct(
  body: ProductCreateRequest,
): Promise<ProductDetail> {
  return apiFetch<ProductDetail>("/api/products", { method: "POST", body });
}

export function fetchProduct(id: number): Promise<ProductDetail> {
  return apiFetch<ProductDetail>(`/api/products/${id}`);
}

export function patchProduct(
  id: number,
  body: ProductPatchRequest,
): Promise<ProductDetail> {
  return apiFetch<ProductDetail>(`/api/products/${id}`, {
    method: "PATCH",
    body,
  });
}

export function deleteProduct(id: number): Promise<ProductDeleteResponse> {
  return apiFetch<ProductDeleteResponse>(`/api/products/${id}`, {
    method: "DELETE",
  });
}

export function fetchCategoriesList(
  query?: Record<string, string | number | undefined>,
): Promise<CategoriesListResponse> {
  const qs = buildQuery({ page: 1, page_size: 100, ...query });
  return fetchOrEmptyList(
    () => apiFetch<CategoriesListResponse>(`/api/categories${qs}`),
    emptyList(100),
  );
}

export function createCategory(
  body: CategoryCreateRequest,
): Promise<CategoryDetail> {
  return apiFetch<CategoryDetail>("/api/categories", { method: "POST", body });
}

export function fetchCategory(id: number): Promise<CategoryDetail> {
  return apiFetch<CategoryDetail>(`/api/categories/${id}`);
}

export function patchCategory(
  id: number,
  body: CategoryPatchRequest,
): Promise<CategoryDetail> {
  return apiFetch<CategoryDetail>(`/api/categories/${id}`, {
    method: "PATCH",
    body,
  });
}

export function deleteCategory(id: number): Promise<CategoryDeleteResponse> {
  return apiFetch<CategoryDeleteResponse>(`/api/categories/${id}`, {
    method: "DELETE",
  });
}

export function fetchOrdersList(
  query?: Record<string, string | number | undefined> & {
    customerId?: number;
  },
): Promise<OrdersListResponse> {
  const { customerId, ...rest } = query ?? {};
  const qs = buildQuery(
    {
      page: 1,
      page_size: 100,
      ...rest,
      ...(customerId != null ? { customer_id: customerId } : {}),
    },
    { includeReportingTz: true },
  );
  return fetchOrEmptyList(
    () => apiFetch<OrdersListResponse>(`/api/orders${qs}`),
    emptyList(100),
  );
}

export function fetchOrder(id: number): Promise<OrderDetail> {
  return apiFetch<OrderDetail>(`/api/orders/${id}`);
}

export function patchOrderStatus(
  id: number,
  body: OrderStatusPatchRequest,
): Promise<OrderDetail> {
  return apiFetch<OrderDetail>(`/api/orders/${id}`, {
    method: "PATCH",
    body,
  });
}

export function patchOrderDelivery(
  id: number,
  body: OrderDeliveryPatchRequest,
): Promise<OrderDetail> {
  return apiFetch<OrderDetail>(`/api/orders/${id}/delivery`, {
    method: "PATCH",
    body,
  });
}

export function fetchCustomersList(
  query?: Record<string, string | number | undefined>,
): Promise<CustomersListResponse> {
  const qs = buildQuery({ page: 1, page_size: 100, ...query }, { includeReportingTz: true });
  return fetchOrEmptyList(
    () => apiFetch<CustomersListResponse>(`/api/customers${qs}`),
    emptyList(100),
  );
}

export function fetchCustomer(id: number): Promise<CustomerDetail> {
  return apiFetch<CustomerDetail>(`/api/customers/${id}`);
}

export function fetchCustomerActivity(
  id: number,
  query?: {
    kind?: string;
    period?: string;
    page?: number;
    page_size?: number;
  },
): Promise<CustomerActivityListResponse> {
  const qs = buildQuery(
    {
      page: query?.page ?? 1,
      page_size: query?.page_size ?? 50,
      kind: query?.kind === "all" ? undefined : query?.kind,
      period: query?.period,
    },
    { includeReportingTz: true },
  );
  return fetchOrEmptyList(
    () =>
      apiFetch<CustomerActivityListResponse>(
        `/api/customers/${id}/activity${qs}`,
      ),
    emptyList(50),
  );
}

export function fetchCustomerSessions(
  id: number,
  query?: { page?: number; page_size?: number; period?: string },
): Promise<CustomerSessionsListResponse> {
  const qs = buildQuery(
    {
      page: query?.page ?? 1,
      page_size: query?.page_size ?? 20,
      period: query?.period,
    },
    { includeReportingTz: true },
  );
  return fetchOrEmptyList(
    () =>
      apiFetch<CustomerSessionsListResponse>(
        `/api/customers/${id}/sessions${qs}`,
      ),
    emptyList(20),
  );
}

export function patchCustomer(
  id: number,
  body: CustomerPatchRequest,
): Promise<CustomerDetail> {
  return apiFetch<CustomerDetail>(`/api/customers/${id}`, {
    method: "PATCH",
    body,
  });
}

export function fetchOverview(
  period: OverviewPeriod = "7d",
): Promise<OverviewResponse> {
  const qs = buildQuery({ period }, { includeReportingTz: true });
  return fetchOrEmptyList(
    () => apiFetch<OverviewResponse>(`/api/overview${qs}`),
    {
      metrics: {
        orders_count: 0,
        orders_delta_pct: "0",
        revenue: "0",
        revenue_delta_pct: "0",
        customers_count: 0,
        customers_delta_pct: "0",
        visitors_count: 0,
        visitors_delta_pct: "0%",
      },
      sales_chart: { labels: [], values: [] },
      recent_orders: [],
      bot: { is_running: false, username: null },
      conversion_pct: "0",
      conversion_delta_pct: "0%",
      conversion_funnel: [],
    },
  );
}

export function fetchBot(): Promise<BotResponse> {
  return fetchOrEmptyList(
    () => apiFetch<BotResponse>("/api/bot"),
    {
      display_name: "",
      username: "",
      description: "",
      token_masked: "••••••••",
      token_last4: "",
      has_token: false,
      welcome_enabled: true,
      welcome_message: "",
      is_running: false,
      stats: { messages_7d: 0, users_7d: 0, orders_7d: 0 },
      telegram: null,
    },
  );
}

export function patchBot(body: BotPatchRequest): Promise<BotResponse> {
  return apiFetch<BotResponse>("/api/bot", { method: "PATCH", body });
}

export function startBot(): Promise<BotRunResponse> {
  return apiFetch<BotRunResponse>("/api/bot/start", { method: "POST", body: {} });
}

export function stopBot(): Promise<BotRunResponse> {
  return apiFetch<BotRunResponse>("/api/bot/stop", { method: "POST", body: {} });
}

export function revealBotToken(): Promise<BotTokenRevealResponse> {
  return apiFetch<BotTokenRevealResponse>("/api/bot/token/reveal", {
    method: "POST",
    body: {},
  });
}

export function fetchBotCommands(): Promise<BotCommandsListResponse> {
  return fetchOrEmptyList(
    () => apiFetch<BotCommandsListResponse>("/api/bot/commands"),
    { items: [], total: 0 },
  );
}

export function fetchBotBroadcasts(): Promise<BotBroadcastsListResponse> {
  return fetchOrEmptyList(
    () => apiFetch<BotBroadcastsListResponse>("/api/bot/broadcasts"),
    { items: [], total: 0 },
  );
}

export function fetchBotEvents(): Promise<BotEventsListResponse> {
  return fetchOrEmptyList(
    () => apiFetch<BotEventsListResponse>("/api/bot/events"),
    { items: [], total: 0 },
  );
}

export function fetchBotActivity(
  period: string,
): Promise<BotActivityChartsResponse> {
  const qs = buildQuery({ period }, { includeReportingTz: true });
  return fetchOrEmptyList(
    () => apiFetch<BotActivityChartsResponse>(`/api/bot/activity${qs}`),
    {
      period,
      charts: {
        messages: { labels: [], values: [] },
        users: { labels: [], values: [] },
        orders: { labels: [], values: [] },
      },
    },
  );
}

export function fetchAnalyticsOverview(
  period: string,
): Promise<AnalyticsOverviewResponse> {
  const qs = buildQuery({ period }, { includeReportingTz: true });
  return fetchOrEmptyList(
    () => apiFetch<AnalyticsOverviewResponse>(`/api/analytics/overview${qs}`),
    {
      kpis: [],
      dynamics: { value: "0", delta: "0", labels: [], series: [] },
      growth_pct: "0",
      repeat_pct: "0",
      conversion_pct: "0",
      categories: [],
      top_products: [],
    },
  );
}

export function fetchAnalyticsSales(
  period: string,
  granularity: string,
): Promise<AnalyticsSalesResponse> {
  const qs = buildQuery({ period, granularity }, { includeReportingTz: true });
  return fetchOrEmptyList(
    () => apiFetch<AnalyticsSalesResponse>(`/api/analytics/sales${qs}`),
    {
      kpis: [],
      dynamics: { value: "0", delta: "0", labels: [], series: [] },
      statuses: [],
      statuses_total: 0,
      recent_orders: [],
    },
  );
}

export function fetchAnalyticsProducts(
  period: string,
  table: string,
): Promise<AnalyticsProductsResponse> {
  const qs = buildQuery({ period, table }, { includeReportingTz: true });
  return fetchOrEmptyList(
    () => apiFetch<AnalyticsProductsResponse>(`/api/analytics/products${qs}`),
    {
      kpis: [],
      dynamics: { value: "0", delta: "0%", labels: [], series: [] },
      categories: [],
      categories_total: 0,
      top: [],
      table_rows: [],
    },
  );
}

export function fetchAnalyticsCustomers(
  period: string,
  series: string,
): Promise<AnalyticsCustomersResponse> {
  const qs = buildQuery({ period, series }, { includeReportingTz: true });
  return fetchOrEmptyList(
    () => apiFetch<AnalyticsCustomersResponse>(`/api/analytics/customers${qs}`),
    {
      kpis: [],
      series: { labels: [], values: [] },
      dynamics: { value: "0", delta: "0%", labels: [], series: [] },
      types: [],
      top_customers: [],
    },
  );
}

export type PlatformBotsListResponse = {
  items: Array<{
    store_id: number;
    store_name: string;
    store_slug: string;
    display_name: string;
    username: string;
    has_token: boolean;
    is_running: boolean;
  }>;
  total: number;
  page: number;
  page_size: number;
};

export function fetchPlatformOverview(
  period: OverviewPeriod = "7d",
  storeId?: number | null,
): Promise<OverviewResponse> {
  const qs = buildQuery(
    {
      period,
      store_id: storeId ?? undefined,
    },
    { includeReportingTz: true },
  );
  return apiFetch<OverviewResponse>(`/api/platform/overview${qs}`);
}

export function fetchPlatformOrdersList(
  query?: Record<string, string | number | undefined>,
): Promise<OrdersListResponse> {
  const qs = buildQuery({ page: 1, page_size: 100, ...query }, { includeReportingTz: true });
  return apiFetch<OrdersListResponse>(`/api/platform/orders${qs}`);
}

export function fetchPlatformProductsList(
  query?: Record<string, string | number | undefined>,
): Promise<ProductsListResponse> {
  const qs = buildQuery({ page: 1, page_size: 100, ...query });
  return apiFetch<ProductsListResponse>(`/api/platform/products${qs}`);
}

export function fetchPlatformCustomersList(
  query?: Record<string, string | number | undefined>,
): Promise<CustomersListResponse> {
  const qs = buildQuery({ page: 1, page_size: 100, ...query });
  return apiFetch<CustomersListResponse>(`/api/platform/customers${qs}`);
}

export function fetchPlatformCategoriesList(
  query?: Record<string, string | number | undefined>,
): Promise<CategoriesListResponse> {
  const qs = buildQuery({ page: 1, page_size: 100, ...query });
  return apiFetch<CategoriesListResponse>(`/api/platform/categories${qs}`);
}

export function fetchPlatformBotsList(
  query?: Record<string, string | number | undefined>,
): Promise<PlatformBotsListResponse> {
  const qs = buildQuery({ page: 1, page_size: 100, ...query });
  return apiFetch<PlatformBotsListResponse>(`/api/platform/bots${qs}`);
}

export function fetchPlatformAnalyticsOverview(
  period: string,
  storeId?: number | null,
): Promise<AnalyticsOverviewResponse> {
  const qs = buildQuery(
    { period, store_id: storeId ?? undefined },
    { includeReportingTz: true },
  );
  return fetchOrEmptyList(
    () => apiFetch<AnalyticsOverviewResponse>(`/api/platform/analytics/overview${qs}`),
    {
      kpis: [],
      dynamics: { value: "0", delta: "0", labels: [], series: [] },
      growth_pct: "0",
      repeat_pct: "0",
      conversion_pct: "0",
      categories: [],
      top_products: [],
    },
  );
}

export function fetchPlatformAnalyticsSales(
  period: string,
  granularity: string,
  storeId?: number | null,
): Promise<AnalyticsSalesResponse> {
  const qs = buildQuery(
    { period, granularity, store_id: storeId ?? undefined },
    { includeReportingTz: true },
  );
  return fetchOrEmptyList(
    () => apiFetch<AnalyticsSalesResponse>(`/api/platform/analytics/sales${qs}`),
    {
      kpis: [],
      dynamics: { value: "0", delta: "0", labels: [], series: [] },
      statuses: [],
      statuses_total: 0,
      recent_orders: [],
    },
  );
}

export function fetchPlatformAnalyticsProducts(
  period: string,
  table: string,
  storeId?: number | null,
): Promise<AnalyticsProductsResponse> {
  const qs = buildQuery(
    { period, table, store_id: storeId ?? undefined },
    { includeReportingTz: true },
  );
  return fetchOrEmptyList(
    () => apiFetch<AnalyticsProductsResponse>(`/api/platform/analytics/products${qs}`),
    {
      kpis: [],
      dynamics: { value: "0", delta: "0%", labels: [], series: [] },
      categories: [],
      categories_total: 0,
      top: [],
      table_rows: [],
    },
  );
}

export function fetchPlatformAnalyticsCustomers(
  period: string,
  series: string,
  storeId?: number | null,
): Promise<AnalyticsCustomersResponse> {
  const qs = buildQuery(
    { period, series, store_id: storeId ?? undefined },
    { includeReportingTz: true },
  );
  return fetchOrEmptyList(
    () => apiFetch<AnalyticsCustomersResponse>(`/api/platform/analytics/customers${qs}`),
    {
      kpis: [],
      series: { labels: [], values: [] },
      dynamics: { value: "0", delta: "0%", labels: [], series: [] },
      types: [],
      top_customers: [],
    },
  );
}

function buildQuery(
  params: Record<string, string | number | undefined | null>,
  opts?: { includeReportingTz?: boolean },
): string {
  const merged = { ...params };
  if (opts?.includeReportingTz) {
    merged.timezone = merged.timezone ?? reportingTimezoneQuery();
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(merged)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}
