import { apiFetch } from "@/market/lib/api";
import type { DisplayOption } from "@/market/lib/product";

export type OrderStatus =
  | "pending_payment"
  | "paid"
  | "fulfilling"
  | "shipped"
  | "completed"
  | "cancelled"
  | "expired"
  | "failed"
  /** Market order pipeline statuses. */
  | "new"
  | "confirmed"
  | "assembling"
  | "delivering";

export type OrderAddress = {
  full_name?: string;
  phone?: string;
  email?: string;
  country?: string;
  city?: string;
  line1?: string;
  line2?: string;
  apartment?: string;
  entrance?: string;
  floor?: string;
  intercom_code?: string;
  courier_comment?: string;
  lat?: number;
  lng?: number;
  postal_code?: string;
  district_name?: string;
  region_name?: string;
  branch_name?: string;
  branch_address?: string;
  branch_hours_text?: string;
  branch_rest_days?: string;
  branch_landmark?: string;
  eta_date?: string;
};

export type OrderDelivery = {
  show: boolean;
  /** False when ready for pickup — hide “arrives on”. */
  show_eta?: boolean;
  eta_date?: string;
  hours_text?: string;
  rest_days?: string;
  branch_name?: string;
  landmark?: string;
};

export type OrderPickup = {
  ready: boolean;
  barcode?: string;
  note?: string;
};

export type OrderLine = {
  product_id?: number | null;
  sku: string;
  name: string;
  quantity: number;
  unit_price?: string;
  line_total: string;
  tone?: string | null;
  snapshot: {
    product_slug?: string;
    sku?: string;
    category_name?: string;
    options?: Record<string, string | boolean | number>;
    options_display?: DisplayOption[];
    size?: string;
    color?: string;
    /** Cover media snapshot; `{ url, alt? }` or null when absent. */
    cover?: { url: string; alt?: string } | null;
  } | null;
};

export type Order = {
  id: number;
  /** Public order number, e.g. 12394930-0015. */
  number: string;
  status: OrderStatus;
  currency: string;
  subtotal?: string;
  shipping?: string;
  tax?: string;
  discount?: string;
  total: string;
  expires_at?: string | null;
  paid_at?: string | null;
  created_at: string;
  shipping_address?: OrderAddress | null;
  delivery?: OrderDelivery | null;
  pickup?: OrderPickup | null;
  items: OrderLine[];
};

const TERMINAL_ORDER_STATUSES = new Set<OrderStatus>([
  "completed",
  "cancelled",
  "expired",
  "failed",
]);

export function isTerminalOrderStatus(status: string): boolean {
  return TERMINAL_ORDER_STATUSES.has(status as OrderStatus);
}

/** Ready-for-pickup CTA — never on terminal statuses. */
export function isOrderPickupReady(order: Pick<Order, "status" | "pickup">): boolean {
  return order.status === "shipped" && Boolean(order.pickup?.ready);
}

/** Store delivery ETA / branch strip — not used on market (Telegram + seller handle courier). */
export function shouldShowOrderDelivery(_order: Pick<Order, "status" | "delivery">): boolean {
  return false;
}

export function shouldShowOrderEta(order: Pick<Order, "status" | "delivery">): boolean {
  if (!shouldShowOrderDelivery(order)) return false;
  if (order.status === "shipped") return false;
  if (order.delivery?.show_eta === false) return false;
  return Boolean((order.delivery?.eta_date || "").trim());
}

const STATUS_KEY: Record<OrderStatus, string> = {
  pending_payment: "orderStatusPendingPayment",
  paid: "orderStatusPaid",
  fulfilling: "orderStatusFulfilling",
  shipped: "orderStatusShipped",
  completed: "orderStatusCompleted",
  cancelled: "orderStatusCancelled",
  expired: "orderStatusExpired",
  failed: "orderStatusFailed",
  // No-pay checkout creates `new` — show “Processing”, not “Paid”.
  new: "orderStatusProcessing",
  confirmed: "orderStatusProcessing",
  assembling: "orderStatusFulfilling",
  delivering: "orderStatusDelivering",
};

export function orderStatusKey(status: string): string {
  return STATUS_KEY[status as OrderStatus] ?? "orderStatusFailed";
}

/** Default approximate arrival window shown at checkout / orders. */
export const ORDER_ETA_DAYS = 15;

/** Split working-hours text into label/value rows (no raw ; / : clutter). */
export function parseBranchHoursRows(hoursText: string): { label: string; value: string }[] {
  const raw = (hoursText || "").trim();
  if (!raw) return [];
  const chunks = raw
    .split(/[;\n|]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const rows: { label: string; value: string }[] = [];
  for (const chunk of chunks) {
    const colon = chunk.search(/[:：]/);
    if (colon > 0) {
      const label = chunk.slice(0, colon).trim();
      const value = chunk.slice(colon + 1).trim();
      // Day-range labels rarely contain digits; times do — keep time colons in value.
      if (label && value && !/\d/.test(label)) {
        rows.push({ label, value });
        continue;
      }
    }
    rows.push({ label: "", value: chunk });
  }
  return rows;
}

/** Drop a leading district token from an address when district is shown separately. */
export function stripDistrictFromAddress(address: string, district: string): string {
  const addr = (address || "").trim();
  if (!addr) return addr;
  const dist = (district || "").trim();
  const looksLikeDistrict = (value: string) =>
    /(?:район|р-н|р\.|туман|tumani|tuman)\b/i.test(value);
  const core = (value: string) =>
    value
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/tumani\b/gi, "")
      .replace(/tuman\b/gi, "")
      .replace(/район|р-н|р\.|туман/gi, "")
      .replace(/ский|ный|овый/gi, "")
      .replace(/[\s.\-_/']+/g, "");

  const parts = addr.split(/,\s*/);
  if (parts.length >= 2) {
    const head = parts[0] || "";
    // Always drop a leading "… район/туман" segment (Latin district vs Cyrillic address).
    if (looksLikeDistrict(head) || (dist && core(head) === core(dist))) {
      return parts.slice(1).join(", ").trim() || addr;
    }
  }
  if (!dist) return addr;
  const d = core(dist);
  const head = core(parts[0] || addr);
  if (d && head.startsWith(d)) {
    if (parts.length >= 2) return parts.slice(1).join(", ").trim() || addr;
    const stripped = addr
      .replace(/^(?:[\w.\-/\s'’]{0,80}?)(?:район|р-н|р\.|туман|tumani|tuman)\s*[,.\-_/]*\s*/i, "")
      .trim();
    if (stripped && stripped !== addr) return stripped;
  }
  return addr;
}

export function formatOrderDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const loc = locale === "uz" ? "uz-Latn" : locale;
  const datePart = new Intl.DateTimeFormat(loc, {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
    .format(date)
    .replace(/\s*г\.?\s*/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const timePart = new Intl.DateTimeFormat(loc, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${datePart}, ${timePart}`;
}

/** Format ETA date (YYYY-MM-DD) as an exact calendar date (day + month). */
export function formatOrderEtaDate(
  isoDate: string | undefined,
  locale: string,
  _dict?: Record<string, string>,
): string {
  const raw = (isoDate || "").trim();
  if (!raw) return "";
  const eta = new Date(`${raw.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(eta.getTime())) return raw;
  const loc = locale === "uz" ? "uz-Latn" : locale;
  return new Intl.DateTimeFormat(loc, {
    day: "numeric",
    month: "long",
  }).format(eta);
}

/** Checkout headline: exact date ORDER_ETA_DAYS from today. */
export function formatCheckoutEtaLabel(locale: string, _dict?: Record<string, string>): string {
  const eta = new Date();
  eta.setDate(eta.getDate() + ORDER_ETA_DAYS);
  const loc = locale === "uz" ? "uz-Latn" : locale;
  return new Intl.DateTimeFormat(loc, {
    day: "numeric",
    month: "long",
  }).format(eta);
}

export function orderItemCount(order: Order): number {
  return order.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
}

/** Catalog PDP key when backend says the product is still reachable (no dead links). */
export function orderItemProductHrefKey(item: OrderLine): string | null {
  const raw = (item.snapshot?.product_slug ?? "").trim();
  return raw || null;
}

/** Newest first — mirrors backend `order_by("-created_at", "-id")`. */
export function compareOrdersNewestFirst(a: Order, b: Order): number {
  const ta = Date.parse(a.created_at) || 0;
  const tb = Date.parse(b.created_at) || 0;
  if (tb !== ta) return tb - ta;
  return (Number(b.id) || 0) - (Number(a.id) || 0);
}

export function sortOrdersNewestFirst(orders: readonly Order[]): Order[] {
  return [...orders].sort(compareOrdersNewestFirst);
}

export async function fetchOrders(opts: {
  page?: number;
  pageSize?: number;
  scope?: "all" | "active";
} = {}): Promise<{ items: Order[]; page: number; page_size: number; total: number }> {
  const params = new URLSearchParams({
    page: String(opts.page || 1),
    page_size: String(opts.pageSize || 10),
  });
  if (opts.scope === "active") params.set("scope", "active");
  const res = await apiFetch<{
    items: Order[];
    page: number;
    page_size: number;
    total: number;
  }>(`/orders?${params.toString()}`);
  return {
    ...res,
    items: sortOrdersNewestFirst(res.items ?? []),
  };
}

export async function fetchOrder(id: string | number): Promise<Order> {
  return apiFetch<Order>(`/orders/${encodeURIComponent(String(id))}`);
}
