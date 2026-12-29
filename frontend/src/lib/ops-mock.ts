/** Dev-only ops panel stand-in. Never used when the mock cookie is absent. */

import type { BillingSummaryResponse, MeSettingsResponse, MeShellResponse } from "@/types/api";
import type {
  OpsCustomer,
  OpsCustomerActivity,
  OpsCustomerSession,
  OpsOrder,
  OpsProject,
  OpsStats,
} from "@/types/ops";

export const OPS_MOCK_COOKIE = "console-ops-mock";
export const OPS_MOCK_LOGIN = "admin";
export const OPS_MOCK_PASSWORD = "admin";

type MutableOrder = OpsOrder;

const people = {
  ali: { id: 1, first: "Ali", last: "Karimov", username: "ali" },
  sara: { id: 2, first: "Sara", last: "Yusupova", username: "sara" },
  tim: { id: 3, first: "Timur", last: "Azizov", username: "tim" },
  nola: { id: 4, first: "Nola", last: "Rahimova", username: "nola" },
} as const;

const orderClientById: Record<string, (typeof people)[keyof typeof people]> = {
  b1: people.nola,
  b2: people.tim,
};

function order(
  _project: OpsProject,
  id: string,
  number: number,
  status: string,
  amount: string,
  asset: string,
  crypto: string,
  counterparty: string,
): MutableOrder {
  const handle = counterparty.replace(/^@/, "").toLowerCase();
  const person = orderClientById[id] ?? people[handle as keyof typeof people] ?? people.ali;
  return {
    id,
    number,
    status,
    amount_fiat: amount,
    fiat_currency: "UZS",
    asset_symbol: asset,
    amount_crypto: crypto,
    counterparty,
    client_id: person.id,
    client_name: `${person.first} ${person.last}`,
    client_first_name: person.first,
    client_last_name: person.last,
    client_photo: "",
    client_username: person.username,
    created_at: "2026-12-27T08:30:00.000Z",
    updated_at: "2026-12-27T09:10:00.000Z",
    paid_at: status === "pending_payment" ? null : "2026-12-27T08:40:00.000Z",
    completed_at: status === "completed" ? "2026-12-27T09:10:00.000Z" : null,
    failed_at: status === "failed" ? "2026-12-27T09:00:00.000Z" : null,
    failure_reason: status === "failed" ? "Provider error" : "",
    freeze_reason: status === "frozen" ? "Manual review" : "",
    discount_fiat: id === "a1" || id === "b1" ? "15000.00" : "0.00",
  };
}

const orders: Record<OpsProject, MutableOrder[]> = {
  starpay: [
    order("starpay", "a1", 1042, "fulfilling", "150000.00", "STARS", "50", "@ali"),
    order("starpay", "a2", 1041, "pending_payment", "89000.00", "PREMIUM", "3", "@sara"),
    order("starpay", "a3", 1038, "completed", "240000.00", "STARS", "100", "@tim"),
    order("starpay", "a4", 1037, "paid", "50000.00", "STARS", "20", "@nola"),
    order("starpay", "a5", 1036, "sending", "72000.00", "STARS", "30", "@tim"),
    order("starpay", "a6", 1035, "cancelled", "15000.00", "PREMIUM", "1", "@sara"),
    order("starpay", "a7", 1034, "failed", "99000.00", "STARS", "40", "@ali"),
  ],
  bitz: [
    order("bitz", "b1", 880, "paid", "320000.00", "GRAM", "25", "UQBItz8k3mN0pQ2rS4tU6vW8xY0zA1bC3dE5fG7hI9jK91"),
    order("bitz", "b2", 879, "frozen", "110000.00", "GRAM", "4.5", "UQTon4aB6cD8eF0gH2iJ4kL6mN8oP0qR2sT4uV6wX8yZ12"),
  ],
};

const customers: Record<OpsProject, OpsCustomer[]> = {
  starpay: withCounts("starpay", [
    customer(1, 10001, "ali", "Ali", "Karimov", false),
    customer(2, 10002, "sara", "Sara", "Yusupova", false, true),
  ]),
  bitz: withCounts("bitz", [
    customer(3, 20001, "tim", "Timur", "Azizov", true),
    customer(4, 20002, "nola", "Nola", "Rahimova", false),
  ]),
};

function withCounts(project: OpsProject, rows: OpsCustomer[]): OpsCustomer[] {
  return rows.map((row) => {
    const mine = orders[project].filter((item) => item.client_id === row.id);
    const spent = mine
      .filter((item) => item.status === "completed")
      .reduce((sum, item) => sum + Number(item.amount_fiat), 0);
    const last = mine
      .map((item) => item.created_at)
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? null;
    return {
      ...row,
      orders_count: mine.length,
      spent: spent.toFixed(2),
      spent_currency: "UZS",
      last_order_at: last,
      last_seen_at: row.id === 1 ? new Date().toISOString() : "2026-12-20T10:00:00.000Z",
      online: row.id === 1,
    };
  });
}

function customer(
  id: number,
  telegramId: number,
  username: string,
  first: string,
  last: string,
  blocked: boolean,
  frozen = false,
): OpsCustomer {
  return {
    id,
    telegram_id: telegramId,
    username,
    first_name: first,
    last_name: last,
    photo: "",
    is_blocked: blocked,
    is_frozen: frozen,
    created_at: "2026-12-20T10:00:00.000Z",
    orders_count: 0,
    online: id === 1,
    ...traceFor(id),
  };
}

function traceFor(id: number): Pick<OpsCustomer, "phone" | "device" | "location" | "activity" | "sessions"> {
  const profiles: Record<number, { phone: string; device: string; location: string }> = {
    1: { phone: "+998 90 111 22 33", device: "iOS", location: "Tashkent" },
    2: { phone: "+998 93 444 55 66", device: "Android", location: "Samarkand" },
    3: { phone: "+998 97 777 88 99", device: "Telegram Desktop", location: "Tashkent" },
    4: { phone: "+998 88 101 20 30", device: "Telegram Web", location: "Bukhara" },
  };
  const profile = profiles[id] ?? { phone: "", device: "Telegram", location: "" };
  const activity: OpsCustomerActivity[] = [
    { id: id * 10 + 1, kind: "login", detail: `${profile.device} · ${profile.location}`, created_at: "2026-12-27T08:20:00.000Z" },
    { id: id * 10 + 2, kind: "order_created", detail: id === 1 ? "1042" : "1034", created_at: "2026-12-27T08:30:00.000Z" },
    { id: id * 10 + 3, kind: "product_viewed", detail: "stars", created_at: "2026-12-26T12:10:00.000Z" },
  ];
  const sessions: OpsCustomerSession[] = [
    {
      id: id * 10 + 1,
      client_session_id: `s-${id}-a`,
      device_label: profile.device,
      device_type: "ios",
      ip_address: "185.139.137.10",
      location: profile.location,
      started_at: "2026-12-27T08:15:00.000Z",
      last_active_at: "2026-12-27T08:42:00.000Z",
      ended_at: "2026-12-27T08:42:00.000Z",
      active: false,
    },
    {
      id: id * 10 + 2,
      client_session_id: `s-${id}-b`,
      device_label: profile.device,
      device_type: "ios",
      ip_address: "185.139.137.11",
      location: profile.location,
      started_at: "2026-12-20T09:50:00.000Z",
      last_active_at: "2026-12-20T10:05:00.000Z",
      ended_at: "2026-12-20T10:05:00.000Z",
      active: false,
    },
  ];
  return { phone: profile.phone || null, device: profile.device, location: profile.location || null, activity, sessions };
}

export function isOpsMockClient(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((part) => part.trim() === `${OPS_MOCK_COOKIE}=1`);
}

export function writeOpsMockCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${OPS_MOCK_COOKIE}=1; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax`;
}

export function clearOpsMockCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${OPS_MOCK_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
}

function statsFor(project: OpsProject): OpsStats {
  const rows = orders[project];
  return {
    orders_today: rows.length,
    revenue_today: project === "starpay" ? "240000.00" : "320000.00",
    revenue_currency: "UZS",
    in_progress: rows.filter((row) => row.status !== "completed" && row.status !== "cancelled").length,
    completed_today: rows.filter((row) => row.status === "completed").length,
    customers_today: customers[project].length,
    visitors_today: project === "starpay" ? 3 : 1,
    maintenance: project === "bitz",
    bot_username: project === "starpay" ? "starpay_bot" : "bitz_bot",
  };
}

function meSettings(): MeSettingsResponse {
  const shell = meShell();
  return {
    id: shell.id,
    phone: "+998901234567",
    email: null,
    first_name: shell.first_name,
    last_name: shell.last_name,
    locale: shell.locale,
    timezone: shell.timezone,
    is_platform_admin: false,
    account_status: shell.account_status,
    permissions: shell.permissions,
    current_store: {
      id: 1,
      name: "StoreBox",
      slug: "storebox",
      status: "active",
      role: "owner",
      currency: "UZS",
      description: "Интернет-магазин электроники и аксессуаров",
    },
    photo_url: "",
    notification_prefs: {
      new_order: true,
      low_stock: true,
      new_customer: false,
      broadcast_done: true,
    },
    plan: {
      code: "business",
      status: "active",
      active_until: "2027-01-15T00:00:00.000Z",
      start_eligible: false,
    },
    nav_badges: shell.nav_badges,
    market_setup: shell.market_setup,
  };
}

function billingSummary(): BillingSummaryResponse {
  const plan = meSettings().plan ?? {
    code: "business",
    status: "active",
    active_until: "2027-01-15T00:00:00.000Z",
    start_eligible: false,
  };
  return {
    plan,
    invoices: [
      {
        id: 18,
        date: "2026-12-01T00:00:00.000Z",
        type: "subscription",
        reference: "INV-0018",
        status: "paid",
        amount: "199000",
        currency: "UZS",
        plan_code: "business",
        plan_name: "Business",
        tax_amount: "0",
        discount_amount: "0",
        total_amount: "199000",
        payee_name: null,
        payee_details: null,
        payment_method: "click",
        paid_at: "2026-12-01T08:12:00.000Z",
        is_latest: true,
        created_at: "2026-12-01T08:10:00.000Z",
      },
      {
        id: 11,
        date: "2026-11-01T00:00:00.000Z",
        type: "subscription",
        reference: "INV-0011",
        status: "paid",
        amount: "199000",
        currency: "UZS",
        plan_code: "business",
        plan_name: "Business",
        tax_amount: "0",
        discount_amount: "0",
        total_amount: "199000",
        payee_name: null,
        payee_details: null,
        payment_method: "payme",
        paid_at: "2026-11-01T09:04:00.000Z",
        is_latest: false,
        created_at: "2026-11-01T09:00:00.000Z",
      },
    ],
  };
}

function meShell(): MeShellResponse {
  return {
    id: 1,
    phone: "admin",
    first_name: "Jasur",
    last_name: "Abdullayev",
    locale: "ru",
    timezone: "Asia/Tashkent",
    is_platform_admin: false,
    ops_role: "owner",
    account_status: "active",
    permissions: [],
    current_store: null,
    plan: null,
    nav_badges: { orders: 0, customers: 0 },
    market_setup: {
      required: false,
      store_name: "StarPay",
      description: "Оплата звёзд, Premium и подарков в Telegram",
      bot_username: "starpay_bot",
      has_token: true,
      bot_running: true,
      has_payment_method: true,
      payment_method: {
        last4: "4242",
        holder_first_name: "Jasur",
        holder_last_name: "Abdullayev",
        brand: "uzcard",
      },
      notify_telegram: "jasur",
      notify_telegram_id: 1,
      delivery: { free: true, price: "0" },
    },
  };
}

function page<T>(items: T[], search: URLSearchParams): { items: T[]; total: number } {
  const limit = Number(search.get("limit") || "20");
  const offset = Number(search.get("offset") || "0");
  const q = (search.get("q") || "").trim().toLowerCase();
  const filtered = q
    ? items.filter((item) => JSON.stringify(item).toLowerCase().includes(q))
    : items;
  return { items: filtered.slice(offset, offset + limit), total: filtered.length };
}

export function opsMockResponse<T>(path: string, method: string): T | null {
  const url = new URL(path, "http://ops.local");
  const route = url.pathname.replace(/\/$/, "");

  if (route === "/api/me") {
    if (url.searchParams.get("view") === "settings") return meSettings() as T;
    return meShell() as T;
  }

  if (route === "/api/billing/summary" && method === "GET") return billingSummary() as T;

  const stats = route.match(/^\/api\/ops\/(all|starpay|bitz)\/stats$/);
  if (stats && method === "GET") {
    if (stats[1] === "all") {
      const star = statsFor("starpay");
      const bit = statsFor("bitz");
      return {
        orders_today: star.orders_today + bit.orders_today,
        revenue_today: "560000.00",
        revenue_currency: "UZS",
        in_progress: star.in_progress + bit.in_progress,
        completed_today: star.completed_today + bit.completed_today,
        customers_today: star.customers_today + bit.customers_today,
        visitors_today: star.visitors_today + bit.visitors_today,
      } as T;
    }
    return statsFor(stats[1] as OpsProject) as T;
  }

  const listOrders = route.match(/^\/api\/ops\/(starpay|bitz)\/orders$/);
  if (listOrders && method === "GET") {
    return page(orders[listOrders[1] as OpsProject], url.searchParams) as T;
  }

  const oneOrder = route.match(/^\/api\/ops\/(starpay|bitz)\/orders\/([^/]+)$/);
  if (oneOrder && method === "GET") {
    const found = orders[oneOrder[1] as OpsProject].find((row) => row.id === oneOrder[2]);
    return (found ?? null) as T;
  }

  const action = route.match(/^\/api\/ops\/(starpay|bitz)\/orders\/([^/]+)\/(process|complete|freeze|unfreeze)$/);
  if (action && method === "POST") {
    const row = orders[action[1] as OpsProject].find((item) => item.id === action[2]);
    if (!row) return null;
    const nextStatus: Record<string, string> = {
      process: "fulfilling",
      complete: "completed",
      freeze: "frozen",
      unfreeze: "paid",
    };
    row.status = nextStatus[action[3]] ?? row.status;
    row.updated_at = new Date().toISOString();
    return { ...row } as T;
  }

  const listCustomers = route.match(/^\/api\/ops\/(starpay|bitz)\/customers$/);
  if (listCustomers && method === "GET") {
    return page(customers[listCustomers[1] as OpsProject], url.searchParams) as T;
  }

  const oneCustomer = route.match(/^\/api\/ops\/(starpay|bitz)\/customers\/(\d+)$/);
  if (oneCustomer && method === "GET") {
    const found = customers[oneCustomer[1] as OpsProject].find((row) => String(row.id) === oneCustomer[2]);
    return (found ?? null) as T;
  }

  if (route === "/api/ops/settings" && method === "GET") {
    return {
      payment: null,
      notify_telegram: "",
      notify_telegram_id: null,
      wallet: null,
      accounts: [],
    } as T;
  }

  if (route.startsWith("/api/ops/settings") && method === "POST") {
    return {
      payment: null,
      notify_telegram: "",
      notify_telegram_id: 1,
      wallet: null,
      accounts: [],
      id: "1",
      authorized: true,
      password_required: false,
    } as T;
  }

  return null;
}
