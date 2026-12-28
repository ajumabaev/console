import { normalizeApiPath } from "@/lib/api-client";
import type {
  MeShellResponse,
  NavBadges,
  OrderListItem,
  OrderProductPreview,
  OrdersListResponse,
  OrderStatus,
  OverviewResponse,
} from "@/types/api";

export const DASHBOARD_SCREENSHOT_PASSTHROUGH = Symbol(
  "dashboard-screenshot-passthrough",
);

/** RSC + client agree on shell state in `?screenshot=1` mode (avoids nav hydration mismatch). */
export function getScreenshotMeShell(): MeShellResponse {
  return { ...MOCK_ME_SHELL };
}

const MOCK_NAV_BADGES: NavBadges = { orders: 12, customers: 0 };

/** Mirrors backend OWNER_PERMS — unlocks full merchant sidebar. */
const MOCK_OWNER_PERMISSIONS = [
  "access_dashboard_shell",
  "manage_store_settings",
  "manage_members_managers",
  "full_catalog",
  "full_orders",
  "bot_settings",
  "analytics",
  "transfer_or_delete_store_later",
] as const;

const MOCK_ME_SHELL: MeShellResponse = {
  id: 1,
  phone: "+998901234567",
  first_name: "Demo",
  last_name: "Owner",
  locale: "ru",
  timezone: "Asia/Tashkent",
  is_platform_admin: false,
  account_status: "active",
  permissions: [...MOCK_OWNER_PERMISSIONS],
  current_store: {
    id: 1,
    name: "Console",
    slug: "storebox",
    status: "active",
    role: "owner",
  },
  stores: [
    {
      id: 1,
      name: "Console",
      slug: "storebox",
      status: "active",
      role: "owner",
    },
  ],
  plan: {
    code: "start",
    status: "active",
    active_until: "2026-12-07T20:59:59.000Z",
    start_eligible: false,
  },
  nav_badges: MOCK_NAV_BADGES,
  market_setup: {
    required: false,
    store_name: "Console",
    description: "",
    bot_username: "storebox_bot",
    has_token: true,
    bot_running: true,
    has_payment_method: true,
    payment_method: null,
    notify_telegram: "",
    notify_telegram_id: null,
    delivery: { free: true, price: "0" },
  },
};

/** Marketing still — matches reference dashboard home (Nov 2026). */
const MOCK_OVERVIEW: OverviewResponse = {
  metrics: {
    orders_count: 4,
    orders_delta_pct: "+33%",
    revenue: "2200000",
    revenue_delta_pct: "+41%",
    customers_count: 3,
    customers_delta_pct: "+50%",
    visitors_count: 58,
    visitors_delta_pct: "+26%",
  },
  sales_chart: {
    labels: [
      "2026-11-24",
      "2026-11-25",
      "2026-11-26",
      "2026-11-27",
      "2026-11-28",
      "2026-11-29",
      "2026-11-30",
    ],
    values: [
      "600000",
      "1100000",
      "900000",
      "2400000",
      "4000000",
      "1500000",
      "1900000",
    ],
  },
  recent_orders: [
    {
      id: 1048,
      number: "1048",
      customer_name: "Азиз Каримов",
      customer_username: "aziz_k",
      total: "850000",
      status: "completed",
      created_at: "2026-11-30T11:24:00.000Z",
      products: [],
    },
    {
      id: 1047,
      number: "1047",
      customer_name: "Дилноза Р.",
      customer_username: "dilnoza",
      total: "420000",
      status: "new",
      created_at: "2026-11-30T09:11:00.000Z",
      products: [],
    },
    {
      id: 1046,
      number: "1046",
      customer_name: "Бекзод А.",
      customer_username: "bekzod",
      total: "630000",
      status: "assembling",
      created_at: "2026-11-30T06:37:00.000Z",
      products: [],
    },
    {
      id: 1045,
      number: "1045",
      customer_name: "Мадина С.",
      customer_username: "madina",
      total: "300000",
      status: "completed",
      created_at: "2026-11-29T13:02:00.000Z",
      products: [],
    },
  ],
  bot: {
    is_running: true,
    username: "storebox_bot",
  },
  conversion_pct: "6.9",
  conversion_delta_pct: "+1.2%",
  conversion_funnel: [
    { key: "visitors", percent: 100, count: 58 },
    { key: "viewed", percent: 72.4, count: 42 },
    { key: "cart", percent: 25.9, count: 15 },
    { key: "ordered", percent: 13.8, count: 8 },
    { key: "completed", percent: 6.9, count: 4 },
  ],
  conversion_clients_total: 58,
};

function mockProduct(name: string, qty: number): OrderProductPreview {
  return {
    name,
    qty,
    tone: "#a1a1aa",
    image_url: null,
    image_variants: null,
  };
}

function mockScreenshotOrder(
  id: number,
  customer: string,
  username: string,
  total: string,
  status: OrderStatus,
  createdAt: string,
  products: OrderProductPreview[],
): OrderListItem {
  return {
    id,
    number: String(id),
    customer_name: customer,
    customer_username: username,
    total,
    status,
    created_at: createdAt,
    products,
  };
}

/** Orders marketing still — 18 rows, first page matches reference (Nov 2026). */
const MOCK_ORDERS_ITEMS: OrderListItem[] = [
  mockScreenshotOrder(
    1048,
    "Мадина Юсупова",
    "madina_y",
    "850000",
    "completed",
    "2026-11-30T11:24:00.000Z",
    [mockProduct("Диван Milano", 1)],
  ),
  mockScreenshotOrder(
    1047,
    "Азиз Каримов",
    "aziz_k",
    "420000",
    "completed",
    "2026-11-30T09:11:00.000Z",
    [mockProduct("Стул Loft", 2)],
  ),
  mockScreenshotOrder(
    1046,
    "Дилноза Рахимова",
    "dilnoza_r",
    "630000",
    "completed",
    "2026-11-30T06:37:00.000Z",
    [mockProduct("Настенная полка", 1)],
  ),
  mockScreenshotOrder(
    1045,
    "Бекзод Алиев",
    "bekzod_a",
    "300000",
    "completed",
    "2026-11-30T05:02:00.000Z",
    [mockProduct("Приставной столик", 1)],
  ),
  mockScreenshotOrder(
    1044,
    "Шахноза Исмоилова",
    "shahnoza_i",
    "1250000",
    "assembling",
    "2026-11-29T13:40:00.000Z",
    [mockProduct("Журнальный столик", 1)],
  ),
  mockScreenshotOrder(
    1043,
    "Тимур Абдуллаев",
    "timur_a",
    "1100000",
    "new",
    "2026-11-29T10:26:00.000Z",
    [mockProduct("Обеденный стул", 2)],
  ),
  mockScreenshotOrder(
    1042,
    "Камола Норматова",
    "kamola_n",
    "780000",
    "completed",
    "2026-11-29T08:15:00.000Z",
    [mockProduct("Комод Urban", 1)],
  ),
  mockScreenshotOrder(
    1041,
    "Рустам Хакимов",
    "rustam_h",
    "560000",
    "delivering",
    "2026-11-28T16:50:00.000Z",
    [mockProduct("Кровать Oslo", 1)],
  ),
  mockScreenshotOrder(
    1040,
    "Нигора Салимова",
    "nigora_s",
    "920000",
    "completed",
    "2026-11-28T12:30:00.000Z",
    [mockProduct("Шкаф Nordic", 1)],
  ),
  mockScreenshotOrder(
    1039,
    "Жахонгир Мирзаев",
    "jahon_m",
    "440000",
    "confirmed",
    "2026-11-28T09:05:00.000Z",
    [mockProduct("Тумба под ТВ", 1)],
  ),
  mockScreenshotOrder(
    1038,
    "Севара Абдуллаева",
    "sevara_a",
    "365000",
    "completed",
    "2026-11-27T18:22:00.000Z",
    [mockProduct("Пуф Cube", 2)],
  ),
  mockScreenshotOrder(
    1037,
    "Отабек Турсунов",
    "otabek_t",
    "510000",
    "assembling",
    "2026-11-27T14:11:00.000Z",
    [mockProduct("Стеллаж Loft", 1)],
  ),
  mockScreenshotOrder(
    1036,
    "Луиза Каримова",
    "luiza_k",
    "690000",
    "completed",
    "2026-11-27T11:00:00.000Z",
    [mockProduct("Кресло Comfort", 1)],
  ),
  mockScreenshotOrder(
    1035,
    "Илхом Рахимов",
    "ilhom_r",
    "275000",
    "new",
    "2026-11-26T17:45:00.000Z",
    [mockProduct("Барный стул", 2)],
  ),
  mockScreenshotOrder(
    1034,
    "Гулнора Эргашева",
    "gulnora_e",
    "880000",
    "completed",
    "2026-11-26T10:20:00.000Z",
    [mockProduct("Обеденный стол", 1)],
  ),
  mockScreenshotOrder(
    1033,
    "Фаррух Усманов",
    "farruh_u",
    "415000",
    "completed",
    "2026-11-25T15:33:00.000Z",
    [mockProduct("Зеркало Arc", 1)],
  ),
  mockScreenshotOrder(
    1032,
    "Зарина Юлдашева",
    "zarina_y",
    "1240000",
    "delivering",
    "2026-11-25T09:18:00.000Z",
    [mockProduct("Модульный диван", 1)],
  ),
  mockScreenshotOrder(
    1031,
    "Алишер Назаров",
    "alisher_n",
    "330000",
    "completed",
    "2026-11-24T13:02:00.000Z",
    [mockProduct("Письменный стол", 1)],
  ),
];

export function getScreenshotOrdersList(): OrdersListResponse {
  return {
    items: [...MOCK_ORDERS_ITEMS],
    total: MOCK_ORDERS_ITEMS.length,
    page: 1,
    page_size: 100,
  };
}

function pathOnly(rawPath: string): string {
  const path = rawPath.split("?")[0] ?? rawPath;
  return normalizeApiPath(path);
}

function searchParams(rawPath: string): URLSearchParams {
  const q = rawPath.includes("?") ? rawPath.slice(rawPath.indexOf("?")) : "";
  return new URLSearchParams(q);
}

type MockFetchInit = { method?: string };

export function dashboardScreenshotMockFetch<T>(
  rawPath: string,
  init: MockFetchInit = {},
): T | typeof DASHBOARD_SCREENSHOT_PASSTHROUGH {
  const pathname = pathOnly(rawPath);
  const params = searchParams(rawPath);

  if (pathname === "/api/me" && params.get("view") === "shell") {
    return { ...MOCK_ME_SHELL } as T;
  }

  if (pathname === "/api/overview") {
    return { ...MOCK_OVERVIEW } as T;
  }

  if (pathname === "/api/orders") {
    return {
      items: [...MOCK_ORDERS_ITEMS],
      total: MOCK_ORDERS_ITEMS.length,
      page: 1,
      page_size: 100,
    } as T;
  }

  if (pathname === "/api/auth/refresh" && init.method === "POST") {
    return { ok: true } as T;
  }

  if (pathname === "/api/me/nav-seen") {
    return { ...MOCK_NAV_BADGES } as T;
  }

  if (pathname === "/api/notifications") {
    return { items: [], total: 0, unread: 0 } as T;
  }

  if (pathname === "/api/billing/summary") {
    return {
      plan: MOCK_ME_SHELL.plan,
      invoices: [],
    } as T;
  }

  return DASHBOARD_SCREENSHOT_PASSTHROUGH;
}