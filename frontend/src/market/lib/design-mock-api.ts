import type { AuthUser } from "@/market/lib/auth";
import type { CartItem, CartPayload } from "@/market/lib/cart";
import { EMPTY_CART } from "@/market/lib/cart";
import type { PublicConfig } from "@/market/lib/catalog";
import type { Order } from "@/market/lib/orders";
import { normalizeApiPath } from "@/market/lib/api-path";

/** Sentinel: design mock does not handle this path — fall through to real API. */
export const DESIGN_MOCK_PASSTHROUGH = Symbol("design-mock-passthrough");

const MOCK_CONFIG: PublicConfig = {
  store_name: "Demo Shop",
  locale: "ru",
  locales: ["ru", "en", "uz"],
  default_currency: "UZS",
  currencies: ["UZS"],
  usd_uzs_rate: "12500",
  usd_eur_rate: "0.92",
  maintenance: false,
  telegram_bot_username: "demo_shop_bot",
  community_url: "",
  yandex_maps_api_key: "",
  yandex_places_configured: false,
  copy: {},
  google_login: false,
  apple_login: false,
  email_login: false,
  phone_login: false,
  payment_methods: [
    { id: "card", available: false, degraded: false },
    { id: "click", available: false, degraded: false },
    { id: "payme", available: false, degraded: false },
  ],
};

const MOCK_ME: AuthUser = {
  id: 9001,
  email: "dev@shop.local",
  locale: "ru",
  timezone: "Asia/Tashkent",
  preferred_currency: "UZS",
  display_name: "Dev Client",
  phone: "+998901234567",
  phone_verified: true,
  has_password: false,
  email_verified: true,
  telegram_id: 10001,
  telegram_username: "demo_dev",
  telegram_first_name: "Dev",
  telegram_last_name: "Client",
};

/** Store-native amounts (UZS) — same semantics as production cart/catalog. */
function uzs(amount: string | number): string {
  return String(Math.round(Number(amount)));
}

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

const MOCK_ORDERS: Order[] = [
  {
    id: 1,
    number: "12394930-0009",
    status: "fulfilling",
    currency: "UZS",
    subtotal: uzs(2_350_000),
    shipping: "0",
    tax: "0",
    discount: "0",
    total: uzs(2_350_000),
    expires_at: null,
    paid_at: daysAgo(1),
    created_at: daysAgo(1),
    shipping_address: {
      full_name: "Dev Client",
      phone: "+998901234567",
      city: "Tashkent",
      line1: "Demo street 1",
      country: "UZ",
    },
    items: [
      {
        sku: "SB-SILK-01",
        name: "Silk Blouse",
        quantity: 1,
        unit_price: uzs(1_500_000),
        line_total: uzs(1_500_000),
        snapshot: {
          product_slug: "silk-blouse",
          size: "M",
          color: "Gold",
          cover: { url: "/logo.svg" },
        },
      },
      {
        sku: "SB-ACC-01",
        name: "Gold Hoops",
        quantity: 1,
        unit_price: uzs(850_000),
        line_total: uzs(850_000),
        snapshot: {
          product_slug: "gold-hoops",
          size: "One size",
          cover: { url: "/logo.svg" },
        },
      },
    ],
  },
  {
    id: 2,
    number: "12394930-0005",
    status: "completed",
    currency: "UZS",
    subtotal: uzs(3_000_000),
    shipping: "0",
    total: uzs(3_000_000),
    paid_at: daysAgo(12),
    created_at: daysAgo(14),
    shipping_address: {
      full_name: "Dev Client",
      city: "Tashkent",
      country: "UZ",
    },
    items: [
      {
        sku: "SB-BAG-01",
        name: "Leather Tote",
        quantity: 1,
        unit_price: uzs(3_000_000),
        line_total: uzs(3_000_000),
        snapshot: {
          product_slug: "leather-tote",
          cover: { url: "/logo.svg" },
        },
      },
    ],
  },
];

const ACTIVE_STATUSES = new Set(["paid", "fulfilling", "shipped"]);

type MockLine = CartItem & { variant_id: number };

let mockCartCurrency = "UZS";
let mockCartLines: MockLine[] = [];
let mockLineSeq = 1;
let mockOrderSeq = 2000;
let mockPaymentSeq = 1;
const MOCK_PAYMENTS: Record<
  string,
  { id: string; status: string; order_id: string; amount: string; currency: string; pay_url: string }
> = {};

function money(n: number): string {
  return n.toFixed(2);
}

function serializeMockCart(): CartPayload {
  const items = mockCartLines.map((row) => ({
    id: row.id,
    quantity: row.quantity,
    sku: row.sku,
    variant_id: row.variant_id,
    available: row.available,
    unavailable: row.unavailable,
    name: row.name,
    product_slug: row.product_slug,
    unit_price: row.unit_price_usd,
    line_total: row.line_total_usd,
    unit_price_usd: row.unit_price_usd,
    line_total_usd: row.line_total_usd,
    cover: row.cover,
    options: row.options,
    options_display: row.options_display,
    material: row.material,
  }));
  const subtotal = items.reduce((sum, item) => sum + Number(item.line_total_usd || 0), 0);
  const shipping = items.length === 0 ? 0 : 0;
  const subtotalS = money(subtotal);
  const shippingS = money(shipping);
  const totalS = money(subtotal + shipping);
  return {
    currency: mockCartCurrency,
    items,
    subtotal: subtotalS,
    shipping: shippingS,
    total: totalS,
    subtotal_usd: subtotalS,
    shipping_usd: shippingS,
    total_usd: totalS,
  };
}

function parseBody(init?: RequestInit): Record<string, unknown> {
  if (!init?.body || typeof init.body !== "string") return {};
  try {
    return JSON.parse(init.body) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function mockError(code: string, status: number, message = ""): never {
  const err = new Error(message || code) as Error & {
    code: string;
    clientMessage: string;
    status: number;
  };
  err.code = code;
  err.clientMessage = message;
  err.status = status;
  throw err;
}

/**
 * Auth / account / cart / checkout mocks for local browser UI (StarPay parity).
 * Catalog + delivery still hit the real backend.
 */
/** Collapse `/public/store/{slug}/…` (and config) back to NikoVella-shaped mock keys. */
function mockLogicalPath(pathname: string): string {
  const storeScoped = pathname.match(/^\/public\/store\/[^/]+(\/.*)?$/);
  if (storeScoped) {
    const rest = storeScoped[1] || "";
    if (!rest || rest === "/") return "/public/config";
    return rest;
  }
  return pathname;
}

export function designMockFetch<T>(
  path: string,
  init: RequestInit = {},
): T | typeof DESIGN_MOCK_PASSTHROUGH {
  const normalized = normalizeApiPath(path);
  const method = (init.method || "GET").toUpperCase();
  const [rawPathname, search = ""] = normalized.split("?");
  const pathname = mockLogicalPath(rawPathname);
  const params = new URLSearchParams(search);

  if ((pathname === "/public/config" || pathname === "/config") && method === "GET") {
    return { ...MOCK_CONFIG, locale: params.get("locale") || MOCK_CONFIG.locale } as T;
  }

  if (pathname === "/me" && method === "GET") {
    return { user: MOCK_ME } as T;
  }

  if (pathname === "/me/channel-subscription" && method === "GET") {
    return {
      subscribed: false,
      checkable: true,
      channel_url: MOCK_CONFIG.community_url || "",
      channel_title: "Channel",
      channel_photo_url: "",
    } as T;
  }

  if (pathname === "/auth/telegram" && method === "POST") {
    return { user: MOCK_ME } as T;
  }

  if (pathname === "/me" && method === "PATCH") {
    const body = parseBody(init);
    if (typeof body.display_name === "string") MOCK_ME.display_name = body.display_name;
    if (typeof body.locale === "string") MOCK_ME.locale = body.locale;
    if (typeof body.preferred_currency === "string") {
      MOCK_ME.preferred_currency = "UZS";
      mockCartCurrency = "UZS";
    }
    if (typeof body.timezone === "string") MOCK_ME.timezone = body.timezone;
    if (typeof body.phone === "string") MOCK_ME.phone = body.phone;
    return MOCK_ME as T;
  }

  if (pathname === "/auth/logout" && method === "POST") {
    return { ok: true } as T;
  }

  if (pathname === "/auth/refresh" && method === "POST") {
    return { ok: true, user: MOCK_ME } as T;
  }

  if (pathname === "/cart" && method === "GET") {
    return serializeMockCart() as T;
  }

  if (pathname === "/cart/items" && method === "POST") {
    const body = parseBody(init);
    const variantId = Number(body.variant_id);
    const quantity = Math.max(1, Number(body.quantity) || 1);
    mockCartCurrency = "UZS";
    if (!Number.isFinite(variantId) || variantId <= 0) {
      mockError("VARIANT_UNAVAILABLE", 404, "This item is not available");
    }
    const productSlug =
      typeof body.product_slug === "string" && body.product_slug.trim()
        ? body.product_slug.trim()
        : `demo-${variantId}`;
    const sku =
      typeof body.sku === "string" && body.sku.trim() ? body.sku.trim() : `DEMO-${variantId}`;
    const name =
      typeof body.name === "string" && body.name.trim()
        ? body.name.trim()
        : `Demo piece #${variantId}`;
    const existing = mockCartLines.find((row) => row.variant_id === variantId);
    if (existing) {
      existing.quantity += quantity;
      existing.line_total_usd = money(Number(existing.unit_price_usd) * existing.quantity);
      existing.product_slug = productSlug;
      existing.sku = sku;
      existing.name = name;
    } else {
      const unit = 225_000;
      mockCartLines.push({
        id: mockLineSeq++,
        variant_id: variantId,
        quantity,
        sku,
        available: 99,
        name,
        product_slug: productSlug,
        unit_price_usd: money(unit),
        line_total_usd: money(unit * quantity),
        cover: { url: "/logo.svg" },
      });
    }
    return serializeMockCart() as T;
  }

  const cartItemMatch = pathname.match(/^\/cart\/items\/(\d+)$/);
  if (cartItemMatch && method === "PATCH") {
    const itemId = Number(cartItemMatch[1]);
    const body = parseBody(init);
    const quantity = Number(body.quantity);
    const index = mockCartLines.findIndex((row) => row.id === itemId);
    if (index < 0) mockError("CART_ITEM_NOT_FOUND", 404, "Cart item not found");
    if (!Number.isFinite(quantity) || quantity < 1) {
      mockCartLines.splice(index, 1);
    } else {
      const row = mockCartLines[index];
      row.quantity = quantity;
      row.line_total_usd = money(Number(row.unit_price_usd) * quantity);
    }
    return serializeMockCart() as T;
  }

  if (pathname === "/checkout/pay" && method === "POST") {
    if (mockCartLines.length === 0) mockError("CART_EMPTY", 400, "Cart is empty");
    const body = parseBody(init);
    const shipping = (body.shipping || {}) as Record<string, unknown>;
    const cart = serializeMockCart();
    const orderId = mockOrderSeq++;
    const paymentId = `10000000-0000-4000-8000-${String(mockPaymentSeq).padStart(12, "0")}`;
    mockPaymentSeq += 1;
    const order: Order = {
      id: orderId,
      number: `12394930-${String(orderId).padStart(4, "0")}`,
      status: "fulfilling",
      currency: "UZS",
      subtotal: cart.subtotal ?? cart.subtotal_usd,
      shipping: cart.shipping ?? cart.shipping_usd,
      total: cart.total ?? cart.total_usd,
      created_at: new Date().toISOString(),
      paid_at: new Date().toISOString(),
      expires_at: null,
      shipping_address: {
        full_name: String(shipping.full_name || MOCK_ME.display_name),
        phone: String(shipping.phone || MOCK_ME.phone),
        email: String(shipping.email || MOCK_ME.email),
        country: String(shipping.country || "UZ"),
        city: String(shipping.city || ""),
        line1: String(shipping.line1 || shipping.branch_address || shipping.branch_name || ""),
      },
      items: mockCartLines.map((row) => ({
        sku: row.sku,
        name: row.name,
        quantity: row.quantity,
        unit_price: row.unit_price ?? row.unit_price_usd,
        line_total: row.line_total ?? row.line_total_usd,
        snapshot: {
          product_slug: row.product_slug,
          cover: row.cover || undefined,
        },
      })),
    };
    MOCK_ORDERS.unshift(order);
    mockCartLines = [];
    MOCK_PAYMENTS[paymentId] = {
      id: paymentId,
      status: "succeeded",
      order_id: String(orderId),
      amount: order.total,
      currency: "UZS",
      pay_url: "",
    };
    // Design mode: instant capture so UI can jump to success.
    return {
      already_paid: true,
      pay_url: "",
      payment_id: paymentId,
      order_id: String(orderId),
      amount: order.total,
      currency: "UZS",
    } as T;
  }

  if (pathname === "/checkout" && method === "POST") {
    if (mockCartLines.length === 0) mockError("CART_EMPTY", 400, "Cart is empty");
    const body = parseBody(init);
    const shipping = (body.shipping || {}) as Record<string, unknown>;
    const cart = serializeMockCart();
    const orderId = mockOrderSeq++;
    const order: Order = {
      id: orderId,
      number: `12394930-${String(orderId).padStart(4, "0")}`,
      status: "new",
      currency: "UZS",
      subtotal: cart.subtotal ?? cart.subtotal_usd,
      shipping: cart.shipping ?? cart.shipping_usd,
      total: cart.total ?? cart.total_usd,
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      shipping_address: {
        full_name: String(shipping.full_name || MOCK_ME.display_name),
        phone: String(shipping.phone || MOCK_ME.phone),
        email: String(shipping.email || MOCK_ME.email),
        country: String(shipping.country || "UZ"),
        city: String(shipping.city || ""),
        line1: String(shipping.line1 || shipping.branch_address || shipping.branch_name || ""),
      },
      items: mockCartLines.map((row) => ({
        sku: row.sku,
        name: row.name,
        quantity: row.quantity,
        unit_price: row.unit_price ?? row.unit_price_usd,
        line_total: row.line_total ?? row.line_total_usd,
        snapshot: {
          product_slug: row.product_slug,
          cover: row.cover || undefined,
        },
      })),
    };
    MOCK_ORDERS.unshift(order);
    mockCartLines = [];
    return order as T;
  }

  const paymentGetMatch = pathname.match(/^\/payments\/([^/]+)$/);
  if (paymentGetMatch && method === "GET") {
    const id = decodeURIComponent(paymentGetMatch[1]);
    const payment = MOCK_PAYMENTS[id];
    if (!payment) mockError("PAYMENT_NOT_FOUND", 404, "Payment not found");
    return {
      id: payment.id,
      status: payment.status,
      amount: payment.amount,
      currency: payment.currency,
      order_id: payment.order_id,
      pay_url: payment.pay_url,
      method: "click",
    } as T;
  }

  const payMatch = pathname.match(/^\/orders\/([^/]+)\/pay$/);
  if (payMatch && method === "POST") {
    const id = Number(decodeURIComponent(payMatch[1]));
    const order = MOCK_ORDERS.find((row) => row.id === id);
    if (!order) mockError("ORDER_NOT_FOUND", 404, "Order not found");
    // Design mode: instant successful capture for UI testing (production uses inPAY).
    order.status = "paid";
    order.paid_at = new Date().toISOString();
    return {
      already_paid: true,
      pay_url: "",
      order_id: String(order.id),
    } as T;
  }

  if (pathname === "/orders" && method === "GET") {
    const scope = params.get("scope");
    const page = Math.max(1, Number(params.get("page") || 1));
    const pageSize = Math.max(1, Number(params.get("page_size") || 10));
    const filtered =
      scope === "active"
        ? MOCK_ORDERS.filter((order) => ACTIVE_STATUSES.has(order.status))
        : MOCK_ORDERS.filter((order) => order.status !== "pending_payment");
    const start = (page - 1) * pageSize;
    const items = filtered.slice(start, start + pageSize);
    return {
      items,
      page,
      page_size: pageSize,
      total: filtered.length,
    } as T;
  }

  const orderMatch = pathname.match(/^\/orders\/([^/]+)$/);
  if (orderMatch && method === "GET") {
    const id = Number(decodeURIComponent(orderMatch[1]));
    const order = MOCK_ORDERS.find((row) => row.id === id);
    if (!order) mockError("NOT_FOUND", 404, "Order not found");
    return order as T;
  }

  // Keep empty shape for callers that expect a cart-like empty when needed.
  if (pathname === "/cart" && method === "DELETE") {
    mockCartLines = [];
    return EMPTY_CART as T;
  }

  if (pathname === "/delivery/places/suggest" && method === "GET") {
    const q = (params.get("q") || "").trim();
    if (q.length < 2) return { items: [] } as T;
    return {
      items: [
        {
          title: q,
          subtitle: "Tashkent, Uzbekistan",
          uri: "",
          value: `${q}, Tashkent`,
        },
      ],
    } as T;
  }

  if (pathname === "/delivery/places/geocode" && method === "GET") {
    const q = (params.get("q") || params.get("uri") || "Tashkent").trim();
    return {
      lat: 41.3111,
      lng: 69.2797,
      label: q.includes(",") ? q : `${q}, Tashkent`,
    } as T;
  }

  return DESIGN_MOCK_PASSTHROUGH;
}
