import type { Locale } from "@/types/landing";

export type AnalyticsTabKey = "overview" | "sales" | "products" | "customers";
export type AnalyticsGranularity = "day" | "week" | "month";
export type AnalyticsProductTableKey = "profitable" | "unpopular" | "lowStock";
export type AnalyticsCustomerSeriesKey = "new" | "total" | "active";
export type AnalyticsCustomerTypeKey = "new" | "active" | "frozen" | "blocked";

export const ANALYTICS_CUSTOMER_TYPE_ORDER: AnalyticsCustomerTypeKey[] = [
  "new",
  "active",
  "frozen",
  "blocked",
];
export type AnalyticsSalesStatusKey =
  | "new"
  | "confirmed"
  | "assembling"
  | "delivering"
  | "completed"
  | "cancelled";

export type AnalyticsPageCopy = {
  tabs: Record<AnalyticsTabKey, string>;
  currencySuffix: string;
  /** Mobile card headers for entity tables. */
  cardTitles: {
    product: string;
    customer: string;
    order: string;
  };
  empty: {
    chart: { title: string; description: string };
    categories: { title: string; description: string };
    topProducts: { title: string; description: string };
    productCategories: { title: string; description: string };
    productTop: { title: string; description: string };
    productTable: { title: string; description: string };
    customerTypes: { title: string; description: string };
    topCustomers: { title: string; description: string };
    orderStatuses: { title: string; description: string };
    recentOrders: { title: string; description: string };
  };
  sales: {
    kpis: Array<{
      key: string;
      label: string;
      value: string;
      delta: string;
      amount?: boolean;
      percent?: boolean;
    }>;
    dynamicsTitle: string;
    dynamicsValue: string;
    dynamicsDelta: string;
    granularity: Record<AnalyticsGranularity, string>;
    chartLabels: Record<AnalyticsGranularity, string[]>;
    statusesTitle: string;
    statusesTotal: string;
    statuses: Array<{
      key: AnalyticsSalesStatusKey;
      label: string;
      percent: number;
      tone: string;
    }>;
    recentTitle: string;
    recentViewAll: string;
    recentColumns: {
      id: string;
      customer: string;
      amount: string;
      status: string;
      date: string;
    };
    recentStatuses: Record<AnalyticsSalesStatusKey, string>;
    recentRows: Array<{
      id: string;
      customer: string;
      amount: string;
      status: AnalyticsSalesStatusKey;
      date: string;
    }>;
  };
  overview: {
    kpis: Array<{
      key: string;
      label: string;
      value: string;
      delta: string;
      amount?: boolean;
    }>;
    dynamicsTitle: string;
    dynamicsValue: string;
    dynamicsDelta: string;
    growthLabel: string;
    growthValue: string;
    growthHint: string;
    repeatLabel: string;
    repeatValue: string;
    repeatHint: string;
    conversionLabel: string;
    conversionValue: string;
    conversionHint: string;
    categoriesTitle: string;
    categories: Array<{ label: string; percent: number }>;
    topProductsTitle: string;
    topViewAll: string;
    topColumns: { product: string; qty: string; revenue: string };
    topProducts: Array<{ name: string; qty: number; revenue: string; tone: string }>;
  };
  products: {
    kpis: Array<{
      key: string;
      label: string;
      value: string;
      delta: string;
      amount?: boolean;
    }>;
    dynamicsTitle: string;
    dynamicsValue: string;
    dynamicsDelta: string;
    categoriesTitle: string;
    categoriesTotal: string;
    categories: Array<{ label: string; percent: number; tone: string }>;
    topTitle: string;
    top: Array<{ name: string; sold: number; tone: string }>;
    tableTitle: string;
    tableViewAll: string;
    tableTabs: Record<AnalyticsProductTableKey, string>;
    tableColumns: {
      product: string;
      sold: string;
      revenue: string;
      profit: string;
      margin: string;
      stock: string;
    };
    tableRows: Record<
      AnalyticsProductTableKey,
      Array<{
        name: string;
        sold: number;
        revenue: string;
        profit: string;
        margin: string;
        tone: string;
      }>
    >;
  };
  customers: {
    kpis: Array<{
      key: string;
      label: string;
      value: string;
      delta: string;
      amount?: boolean;
      percent?: boolean;
    }>;
    dynamicsTitle: string;
    dynamicsValue: string;
    dynamicsDelta: string;
    series: Record<AnalyticsCustomerSeriesKey, string>;
    typesTitle: string;
    /** Center of donut — caption under total count. */
    typesCenter: string;
    typeLabels: Record<AnalyticsCustomerTypeKey, string>;
    types: Array<{ label: string; percent: number; tone: string }>;
    topTitle: string;
    topViewAll: string;
    topColumns: {
      rank: string;
      customer: string;
      orders: string;
      spent: string;
      avg: string;
    };
    topRows: Array<{
      name: string;
      initials: string;
      tone: string;
      orders: number;
      spent: string;
      avg: string;
    }>;
  };
};

export const GRANULARITY_ORDER: AnalyticsGranularity[] = ["day", "week", "month"];
export const PRODUCT_TABLE_ORDER: AnalyticsProductTableKey[] = [
  "profitable",
  "unpopular",
  "lowStock",
];
export const CUSTOMER_SERIES_ORDER: AnalyticsCustomerSeriesKey[] = [
  "new",
  "active",
  "total",
];

const salesRowsEn = [
  { id: "1042", customer: "Dilshod R.", amount: "890000", status: "completed" as const, date: "17 Nov" },
  { id: "1041", customer: "Madina K.", amount: "1250000", status: "assembling" as const, date: "17 Nov" },
  { id: "1040", customer: "Jasur T.", amount: "450000", status: "delivering" as const, date: "16 Nov" },
  { id: "1039", customer: "Aziza M.", amount: "320000", status: "cancelled" as const, date: "16 Nov" },
  { id: "1038", customer: "Bekzod U.", amount: "670000", status: "new" as const, date: "15 Nov" },
];

export const analyticsPageCopy: Record<Locale, AnalyticsPageCopy> = {
  en: {
    tabs: {
      overview: "Overview",
      sales: "Sales",
      products: "Products",
      customers: "Customers",
    },
    currencySuffix: " UZS",
    cardTitles: {
      product: "Product №{id}",
      customer: "Customer №{id}",
      order: "Order №{id}",
    },
    empty: {
      chart: {
        title: "No chart data",
        description: "No points for this period.",
      },
      categories: {
        title: "No category sales",
        description: "Sales by category will show here.",
      },
      topProducts: {
        title: "No top products",
        description: "Best sellers will show here.",
      },
      productCategories: {
        title: "No categories",
        description: "Category share appears after sales.",
      },
      productTop: {
        title: "No products yet",
        description: "Top products appear after sales.",
      },
      productTable: {
        title: "No products",
        description: "Table fills after product sales.",
      },
      customerTypes: {
        title: "No customer types",
        description: "Split appears after customers order.",
      },
      topCustomers: {
        title: "No customers yet",
        description: "Top buyers appear after orders.",
      },
      orderStatuses: {
        title: "No statuses yet",
        description: "Status split appears after orders.",
      },
      recentOrders: {
        title: "No recent orders",
        description: "New orders will show up here.",
      },
    },
    sales: {
      kpis: [
        { key: "revenue", label: "Revenue", value: "24900000", delta: "+16%", amount: true },
        { key: "orders", label: "Orders", value: "247", delta: "+12%" },
        { key: "avg", label: "Average order", value: "100810", delta: "+4%", amount: true },
        { key: "conversion", label: "Conversion", value: "5.8", delta: "+0.9 pp", percent: true },
      ],
      dynamicsTitle: "Sales dynamics",
      dynamicsValue: "24900000",
      dynamicsDelta: "+16%",
      granularity: { day: "Day", week: "Week", month: "Month" },
      chartLabels: {
        day: ["Nov 11", "Nov 12", "Nov 13", "Nov 14", "Nov 15", "Nov 16", "Nov 17"],
        week: ["Oct 18", "Oct 25", "Nov 1", "Nov 8", "Nov 17"],
        month: ["Jul", "Aug", "Sep", "Oct", "Nov"],
      },
      statusesTitle: "Order statuses",
      statusesTotal: "247 orders",
      statuses: [
        { key: "new", label: "New", percent: 8, tone: "#3b82f6" },
        { key: "confirmed", label: "Confirmed", percent: 10, tone: "#6366f1" },
        { key: "assembling", label: "Assembling", percent: 14, tone: "#eab308" },
        { key: "delivering", label: "Delivering", percent: 8, tone: "#f97316" },
        { key: "completed", label: "Completed", percent: 54, tone: "#22c55e" },
        { key: "cancelled", label: "Cancelled", percent: 6, tone: "#ef4444" },
      ],
      recentTitle: "Recent orders",
      recentViewAll: "All orders",
      recentColumns: {
        id: "Order",
        customer: "Customer",
        amount: "Amount",
        status: "Status",
        date: "Date",
      },
      recentStatuses: {
        new: "New",
        confirmed: "Confirmed",
        assembling: "Assembling",
        delivering: "Delivering",
        completed: "Completed",
        cancelled: "Cancelled",
      },
      recentRows: salesRowsEn,
    },
    overview: {
      kpis: [
        { key: "revenue", label: "Revenue", value: "24900000", delta: "+16%", amount: true },
        { key: "orders", label: "Orders", value: "247", delta: "+12%" },
        { key: "customers", label: "Customers", value: "186", delta: "+8%" },
        { key: "aov", label: "Average order", value: "100810", delta: "0%", amount: true },
      ],
      dynamicsTitle: "Revenue dynamics",
      dynamicsValue: "24900000",
      dynamicsDelta: "+16%",
      growthLabel: "Sales growth",
      growthValue: "+16%",
      growthHint: "vs previous period",
      repeatLabel: "Repeat orders",
      repeatValue: "38%",
      repeatHint: "of all orders",
      conversionLabel: "Conversion",
      conversionValue: "5.8%",
      conversionHint: "of visitors",
      categoriesTitle: "Sales by category",
      categories: [
        { label: "Headphones", percent: 32 },
        { label: "Apparel", percent: 24 },
        { label: "Footwear", percent: 18 },
        { label: "Smartwatches", percent: 14 },
        { label: "Accessories", percent: 12 },
      ],
      topProductsTitle: "Top products",
      topViewAll: "All products",
      topColumns: { product: "Product", qty: "Quantity", revenue: "Revenue" },
      topProducts: [
        { name: "AirPods Pro", qty: 48, revenue: "4200000", tone: "#3b82f6" },
        { name: "Watch 5", qty: 36, revenue: "3600000", tone: "#0ea5e9" },
        { name: "Classic Sneakers", qty: 29, revenue: "2800000", tone: "#22c55e" },
        { name: "Oversize Hoodie", qty: 24, revenue: "1900000", tone: "#f59e0b" },
        { name: "Urban Backpack", qty: 18, revenue: "1400000", tone: "#f97316" },
      ],
    },
    products: {
      kpis: [
        { key: "sold", label: "Products sold", value: "1846", delta: "+12%" },
        { key: "revenue", label: "Product revenue", value: "24900000", delta: "+16%", amount: true },
        { key: "products", label: "Total products", value: "412", delta: "0%" },
        { key: "low_stock", label: "Low stock", value: "12", delta: "0%" },
      ],
      dynamicsTitle: "Product sales dynamics",
      dynamicsValue: "1846",
      dynamicsDelta: "+12%",
      categoriesTitle: "Sales by category",
      categoriesTotal: "1 846 pcs",
      categories: [
        { label: "Headphones", percent: 32, tone: "#3b82f6" },
        { label: "Apparel", percent: 24, tone: "#22c55e" },
        { label: "Footwear", percent: 18, tone: "#f59e0b" },
        { label: "Smartwatches", percent: 14, tone: "#a855f7" },
        { label: "Accessories", percent: 12, tone: "#f97316" },
      ],
      topTitle: "Top products by sales",
      top: [
        { name: "Wireless Headphones Pro", sold: 248, tone: "#3b82f6" },
        { name: "Watch 5", sold: 186, tone: "#0ea5e9" },
        { name: "Classic Sneakers", sold: 142, tone: "#22c55e" },
        { name: "Oversize Hoodie", sold: 118, tone: "#f59e0b" },
        { name: "Urban Backpack", sold: 96, tone: "#f97316" },
      ],
      tableTitle: "Product performance",
      tableViewAll: "All products",
      tableTabs: {
        profitable: "Most profitable",
        unpopular: "Least popular",
        lowStock: "Low stock",
      },
      tableColumns: {
        product: "Product",
        sold: "Sold",
        revenue: "Revenue",
        profit: "Profit",
        margin: "Margin",
        stock: "Stock",
      },
      tableRows: {
        profitable: [
          { name: "Wireless Headphones Pro", sold: 248, revenue: "4200000", profit: "1344000", margin: "32%", tone: "#3b82f6" },
          { name: "Watch 5", sold: 186, revenue: "3600000", profit: "1080000", margin: "30%", tone: "#0ea5e9" },
          { name: "Classic Sneakers", sold: 142, revenue: "2800000", profit: "700000", margin: "25%", tone: "#22c55e" },
          { name: "Oversize Hoodie", sold: 118, revenue: "1900000", profit: "456000", margin: "24%", tone: "#f59e0b" },
          { name: "Urban Backpack", sold: 96, revenue: "1400000", profit: "308000", margin: "22%", tone: "#f97316" },
        ],
        unpopular: [
          { name: "Ceramic Mug Set", sold: 12, revenue: "216000", profit: "43200", margin: "20%", tone: "#84cc16" },
          { name: "Daily Planner 2026", sold: 18, revenue: "171000", profit: "51300", margin: "30%", tone: "#14b8a6" },
          { name: "Classic Cap", sold: 24, revenue: "360000", profit: "72000", margin: "20%", tone: "#f97316" },
          { name: "Minimal Desk Lamp", sold: 28, revenue: "896000", profit: "179200", margin: "20%", tone: "#f59e0b" },
          { name: "Leather Crossbody Bag", sold: 31, revenue: "2077000", profit: "415400", margin: "20%", tone: "#ef4444" },
        ],
        lowStock: [
          { name: "Classic Cap", sold: 24, revenue: "360000", profit: "72000", margin: "20%", tone: "#f97316" },
          { name: "Leather Crossbody Bag", sold: 31, revenue: "2077000", profit: "415400", margin: "20%", tone: "#ef4444" },
          { name: "Oversize Hoodie", sold: 118, revenue: "1900000", profit: "456000", margin: "24%", tone: "#f59e0b" },
          { name: "Watch 5", sold: 186, revenue: "3600000", profit: "1080000", margin: "30%", tone: "#0ea5e9" },
          { name: "Classic Sneakers", sold: 142, revenue: "2800000", profit: "700000", margin: "25%", tone: "#22c55e" },
        ],
      },
    },
    customers: {
      kpis: [
        { key: "new", label: "New customers", value: "34", delta: "+21%" },
        { key: "total", label: "Total customers", value: "186", delta: "0%" },
        { key: "active", label: "Active customers", value: "96", delta: "0%" },
        { key: "spent", label: "Total spent", value: "24900000", delta: "0%", amount: true },
      ],
      dynamicsTitle: "Customer acquisition dynamics",
      dynamicsValue: "34",
      dynamicsDelta: "+21%",
      series: { new: "New", total: "Total", active: "Active" },
      typesTitle: "Customer types",
      typesCenter: "Total",
      typeLabels: {
        new: "New",
        active: "Active",
        frozen: "Frozen",
        blocked: "Blocked",
      },
      types: [
        { label: "New", percent: 18, tone: "#3b82f6" },
        { label: "Active", percent: 52, tone: "#22c55e" },
        { label: "Frozen", percent: 6, tone: "#f59e0b" },
        { label: "Blocked", percent: 4, tone: "#ef4444" },
      ],
      topTitle: "Top customers by spend",
      topViewAll: "All customers",
      topColumns: {
        rank: "#",
        customer: "Customer",
        orders: "Orders",
        spent: "Total spent",
        avg: "Avg. order",
      },
      topRows: [
        { name: "Bekzod Umarov", initials: "BU", tone: "#3b82f6", orders: 12, spent: "4850000", avg: "404167" },
        { name: "Madina Karimova", initials: "MK", tone: "#22c55e", orders: 9, spent: "3720000", avg: "413333" },
        { name: "Jasur Tursunov", initials: "JT", tone: "#f59e0b", orders: 8, spent: "2980000", avg: "372500" },
        { name: "Aziza Mirzaeva", initials: "AM", tone: "#ef4444", orders: 7, spent: "2510000", avg: "358571" },
        { name: "Dilshod Rakhimov", initials: "DR", tone: "#0ea5e9", orders: 6, spent: "2140000", avg: "356667" },
      ],
    },
  },
  ru: {
    tabs: {
      overview: "Обзор",
      sales: "Продажи",
      products: "Товары",
      customers: "Клиенты",
    },
    currencySuffix: " сум",
    cardTitles: {
      product: "Товар №{id}",
      customer: "Клиент №{id}",
      order: "Заказ №{id}",
    },
    empty: {
      chart: {
        title: "Нет данных графика",
        description: "За период нет точек.",
      },
      categories: {
        title: "Нет продаж по категориям",
        description: "Здесь появится разбивка по категориям.",
      },
      topProducts: {
        title: "Нет топ-товаров",
        description: "Лидеры продаж появятся здесь.",
      },
      productCategories: {
        title: "Нет категорий",
        description: "Доля категорий появится после продаж.",
      },
      productTop: {
        title: "Нет товаров",
        description: "Топ появится после продаж.",
      },
      productTable: {
        title: "Нет товаров",
        description: "Таблица заполнится после продаж.",
      },
      customerTypes: {
        title: "Нет типов клиентов",
        description: "Разбивка появится после заказов.",
      },
      topCustomers: {
        title: "Нет клиентов",
        description: "Топ покупателей появится после заказов.",
      },
      orderStatuses: {
        title: "Нет статусов",
        description: "Разбивка появится после заказов.",
      },
      recentOrders: {
        title: "Нет заказов",
        description: "Новые заказы появятся здесь.",
      },
    },
    sales: {
      kpis: [
        { key: "revenue", label: "Выручка", value: "24900000", delta: "+16%", amount: true },
        { key: "orders", label: "Заказы", value: "247", delta: "+12%" },
        { key: "avg", label: "Средний чек", value: "100810", delta: "+4%", amount: true },
        { key: "conversion", label: "Конверсия", value: "5.8", delta: "+0.9 п.п.", percent: true },
      ],
      dynamicsTitle: "Динамика продаж",
      dynamicsValue: "24900000",
      dynamicsDelta: "+16%",
      granularity: { day: "День", week: "Неделя", month: "Месяц" },
      chartLabels: {
        day: ["11 ноя", "12 ноя", "13 ноя", "14 ноя", "15 ноя", "16 ноя", "17 ноя"],
        week: ["18 окт", "25 окт", "1 ноя", "8 ноя", "17 ноя"],
        month: ["Июл", "Авг", "Сен", "Окт", "Ноя"],
      },
      statusesTitle: "Статусы заказов",
      statusesTotal: "247 заказов",
      statuses: [
        { key: "new", label: "Новый", percent: 8, tone: "#3b82f6" },
        { key: "confirmed", label: "Подтверждён", percent: 10, tone: "#6366f1" },
        { key: "assembling", label: "В сборке", percent: 14, tone: "#eab308" },
        { key: "delivering", label: "Доставляется", percent: 8, tone: "#f97316" },
        { key: "completed", label: "Завершён", percent: 54, tone: "#22c55e" },
        { key: "cancelled", label: "Отменён", percent: 6, tone: "#ef4444" },
      ],
      recentTitle: "Последние заказы",
      recentViewAll: "Все заказы",
      recentColumns: {
        id: "Заказ",
        customer: "Клиент",
        amount: "Сумма",
        status: "Статус",
        date: "Дата",
      },
      recentStatuses: {
        new: "Новый",
        confirmed: "Подтверждён",
        assembling: "В сборке",
        delivering: "Доставляется",
        completed: "Завершён",
        cancelled: "Отменён",
      },
      recentRows: [
        { id: "1042", customer: "Дилшод Р.", amount: "890000", status: "completed", date: "17 ноя" },
        { id: "1041", customer: "Мадина К.", amount: "1250000", status: "assembling", date: "17 ноя" },
        { id: "1040", customer: "Жасур Т.", amount: "450000", status: "delivering", date: "16 ноя" },
        { id: "1039", customer: "Азиза М.", amount: "320000", status: "cancelled", date: "16 ноя" },
        { id: "1038", customer: "Бекзод У.", amount: "670000", status: "new", date: "15 ноя" },
      ],
    },
    overview: {
      kpis: [
        { key: "revenue", label: "Выручка", value: "24900000", delta: "+16%", amount: true },
        { key: "orders", label: "Заказы", value: "247", delta: "+12%" },
        { key: "customers", label: "Клиенты", value: "186", delta: "+8%" },
        { key: "aov", label: "Средний чек", value: "100810", delta: "0%", amount: true },
      ],
      dynamicsTitle: "Динамика выручки",
      dynamicsValue: "24900000",
      dynamicsDelta: "+16%",
      growthLabel: "Рост продаж",
      growthValue: "+16%",
      growthHint: "к прошлому периоду",
      repeatLabel: "Повторные заказы",
      repeatValue: "38%",
      repeatHint: "от всех заказов",
      conversionLabel: "Конверсия",
      conversionValue: "5.8%",
      conversionHint: "от посетителей",
      categoriesTitle: "Продажи по категориям",
      categories: [
        { label: "Наушники", percent: 32 },
        { label: "Одежда", percent: 24 },
        { label: "Обувь", percent: 18 },
        { label: "Смарт-часы", percent: 14 },
        { label: "Аксессуары", percent: 12 },
      ],
      topProductsTitle: "Топ товаров",
      topViewAll: "Все товары",
      topColumns: { product: "Товар", qty: "Количество", revenue: "Выручка" },
      topProducts: [
        { name: "AirPods Pro", qty: 48, revenue: "4200000", tone: "#3b82f6" },
        { name: "Watch 5", qty: 36, revenue: "3600000", tone: "#0ea5e9" },
        { name: "Classic Sneakers", qty: 29, revenue: "2800000", tone: "#22c55e" },
        { name: "Oversize Hoodie", qty: 24, revenue: "1900000", tone: "#f59e0b" },
        { name: "Urban Backpack", qty: 18, revenue: "1400000", tone: "#f97316" },
      ],
    },
    products: {
      kpis: [
        { key: "sold", label: "Продано товаров", value: "1846", delta: "+12%" },
        { key: "revenue", label: "Выручка от товаров", value: "24900000", delta: "+16%", amount: true },
        { key: "products", label: "Всего товаров", value: "412", delta: "0%" },
        { key: "low_stock", label: "Низкие остатки", value: "12", delta: "0%" },
      ],
      dynamicsTitle: "Динамика продаж товаров",
      dynamicsValue: "1846",
      dynamicsDelta: "+12%",
      categoriesTitle: "Продажи по категориям",
      categoriesTotal: "1 846 шт.",
      categories: [
        { label: "Наушники", percent: 32, tone: "#3b82f6" },
        { label: "Одежда", percent: 24, tone: "#22c55e" },
        { label: "Обувь", percent: 18, tone: "#f59e0b" },
        { label: "Смарт-часы", percent: 14, tone: "#a855f7" },
        { label: "Аксессуары", percent: 12, tone: "#f97316" },
      ],
      topTitle: "Топ товаров по продажам",
      top: [
        { name: "Wireless Headphones Pro", sold: 248, tone: "#3b82f6" },
        { name: "Watch 5", sold: 186, tone: "#0ea5e9" },
        { name: "Classic Sneakers", sold: 142, tone: "#22c55e" },
        { name: "Oversize Hoodie", sold: 118, tone: "#f59e0b" },
        { name: "Urban Backpack", sold: 96, tone: "#f97316" },
      ],
      tableTitle: "Эффективность товаров",
      tableViewAll: "Все товары",
      tableTabs: {
        profitable: "Самые прибыльные",
        unpopular: "Наименее популярные",
        lowStock: "Низкие остатки",
      },
      tableColumns: {
        product: "Товар",
        sold: "Продано",
        revenue: "Выручка",
        profit: "Прибыль",
        margin: "Маржа",
        stock: "Остаток",
      },
      tableRows: {
        profitable: [
          { name: "Wireless Headphones Pro", sold: 248, revenue: "4200000", profit: "1344000", margin: "32%", tone: "#3b82f6" },
          { name: "Watch 5", sold: 186, revenue: "3600000", profit: "1080000", margin: "30%", tone: "#0ea5e9" },
          { name: "Classic Sneakers", sold: 142, revenue: "2800000", profit: "700000", margin: "25%", tone: "#22c55e" },
          { name: "Oversize Hoodie", sold: 118, revenue: "1900000", profit: "456000", margin: "24%", tone: "#f59e0b" },
          { name: "Urban Backpack", sold: 96, revenue: "1400000", profit: "308000", margin: "22%", tone: "#f97316" },
        ],
        unpopular: [
          { name: "Ceramic Mug Set", sold: 12, revenue: "216000", profit: "43200", margin: "20%", tone: "#84cc16" },
          { name: "Daily Planner 2026", sold: 18, revenue: "171000", profit: "51300", margin: "30%", tone: "#14b8a6" },
          { name: "Classic Cap", sold: 24, revenue: "360000", profit: "72000", margin: "20%", tone: "#f97316" },
          { name: "Minimal Desk Lamp", sold: 28, revenue: "896000", profit: "179200", margin: "20%", tone: "#f59e0b" },
          { name: "Leather Crossbody Bag", sold: 31, revenue: "2077000", profit: "415400", margin: "20%", tone: "#ef4444" },
        ],
        lowStock: [
          { name: "Classic Cap", sold: 24, revenue: "360000", profit: "72000", margin: "20%", tone: "#f97316" },
          { name: "Leather Crossbody Bag", sold: 31, revenue: "2077000", profit: "415400", margin: "20%", tone: "#ef4444" },
          { name: "Oversize Hoodie", sold: 118, revenue: "1900000", profit: "456000", margin: "24%", tone: "#f59e0b" },
          { name: "Watch 5", sold: 186, revenue: "3600000", profit: "1080000", margin: "30%", tone: "#0ea5e9" },
          { name: "Classic Sneakers", sold: 142, revenue: "2800000", profit: "700000", margin: "25%", tone: "#22c55e" },
        ],
      },
    },
    customers: {
      kpis: [
        { key: "new", label: "Новые клиенты", value: "34", delta: "+21%" },
        { key: "total", label: "Всего клиентов", value: "186", delta: "0%" },
        { key: "active", label: "Активные клиенты", value: "96", delta: "0%" },
        { key: "spent", label: "Сумма покупок", value: "24900000", delta: "0%", amount: true },
      ],
      dynamicsTitle: "Динамика привлечения клиентов",
      dynamicsValue: "34",
      dynamicsDelta: "+21%",
      series: { new: "Новые", total: "Всего", active: "Активные" },
      typesTitle: "Типы клиентов",
      typesCenter: "Всего",
      typeLabels: {
        new: "Новые",
        active: "Активные",
        frozen: "Замороженные",
        blocked: "Заблокированные",
      },
      types: [
        { label: "Новые", percent: 18, tone: "#3b82f6" },
        { label: "Активные", percent: 52, tone: "#22c55e" },
        { label: "Замороженные", percent: 6, tone: "#f59e0b" },
        { label: "Заблокированные", percent: 4, tone: "#ef4444" },
      ],
      topTitle: "Топ клиентов по сумме покупок",
      topViewAll: "Все клиенты",
      topColumns: {
        rank: "#",
        customer: "Клиент",
        orders: "Заказы",
        spent: "Сумма покупок",
        avg: "Средний чек",
      },
      topRows: [
        { name: "Бекзод Умаров", initials: "БУ", tone: "#3b82f6", orders: 12, spent: "4850000", avg: "404167" },
        { name: "Мадина Каримова", initials: "МК", tone: "#22c55e", orders: 9, spent: "3720000", avg: "413333" },
        { name: "Жасур Турсунов", initials: "ЖТ", tone: "#f59e0b", orders: 8, spent: "2980000", avg: "372500" },
        { name: "Азиза Мирзаева", initials: "АМ", tone: "#ef4444", orders: 7, spent: "2510000", avg: "358571" },
        { name: "Дилшод Рахимов", initials: "ДР", tone: "#0ea5e9", orders: 6, spent: "2140000", avg: "356667" },
      ],
    },
  },
  uz: {
    tabs: {
      overview: "Umumiy",
      sales: "Savdo",
      products: "Mahsulotlar",
      customers: "Mijozlar",
    },
    currencySuffix: " so‘m",
    cardTitles: {
      product: "Mahsulot №{id}",
      customer: "Mijoz №{id}",
      order: "Buyurtma №{id}",
    },
    empty: {
      chart: {
        title: "Grafik ma’lumoti yo‘q",
        description: "Bu davrda nuqtalar yo‘q.",
      },
      categories: {
        title: "Kategoriya savdosi yo‘q",
        description: "Kategoriyalar bo‘yicha taqsimot shu yerda.",
      },
      topProducts: {
        title: "Top mahsulotlar yo‘q",
        description: "Eng yaxshi sotuvlar shu yerda.",
      },
      productCategories: {
        title: "Kategoriyalar yo‘q",
        description: "Ulush savdodan keyin chiqadi.",
      },
      productTop: {
        title: "Mahsulotlar yo‘q",
        description: "Top savdodan keyin chiqadi.",
      },
      productTable: {
        title: "Mahsulotlar yo‘q",
        description: "Jadval savdodan keyin to‘ladi.",
      },
      customerTypes: {
        title: "Mijoz turlari yo‘q",
        description: "Taqsimot buyurtmadan keyin.",
      },
      topCustomers: {
        title: "Mijozlar yo‘q",
        description: "Top xaridorlar buyurtmadan keyin.",
      },
      orderStatuses: {
        title: "Statuslar yo‘q",
        description: "Taqsimot buyurtmadan keyin.",
      },
      recentOrders: {
        title: "Buyurtmalar yo‘q",
        description: "Yangi buyurtmalar shu yerda.",
      },
    },
    sales: {
      kpis: [
        { key: "revenue", label: "Daromad", value: "24900000", delta: "+16%", amount: true },
        { key: "orders", label: "Buyurtmalar", value: "247", delta: "+12%" },
        { key: "avg", label: "O‘rtacha chek", value: "100810", delta: "+4%", amount: true },
        { key: "conversion", label: "Konversiya", value: "5.8", delta: "+0.9 p.p.", percent: true },
      ],
      dynamicsTitle: "Savdo dinamikasi",
      dynamicsValue: "24900000",
      dynamicsDelta: "+16%",
      granularity: { day: "Kun", week: "Hafta", month: "Oy" },
      chartLabels: {
        day: ["11-noy", "12-noy", "13-noy", "14-noy", "15-noy", "16-noy", "17-noy"],
        week: ["18-okt", "25-okt", "1-noy", "8-noy", "17-noy"],
        month: ["Iyl", "Avg", "Sen", "Okt", "Noy"],
      },
      statusesTitle: "Buyurtma holatlari",
      statusesTotal: "247 buyurtma",
      statuses: [
        { key: "new", label: "Yangi", percent: 8, tone: "#3b82f6" },
        { key: "confirmed", label: "Tasdiqlangan", percent: 10, tone: "#6366f1" },
        { key: "assembling", label: "Yig‘ilmoqda", percent: 14, tone: "#eab308" },
        { key: "delivering", label: "Yetkazilmoqda", percent: 8, tone: "#f97316" },
        { key: "completed", label: "Yakunlangan", percent: 54, tone: "#22c55e" },
        { key: "cancelled", label: "Bekor qilingan", percent: 6, tone: "#ef4444" },
      ],
      recentTitle: "So‘nggi buyurtmalar",
      recentViewAll: "Barcha buyurtmalar",
      recentColumns: {
        id: "Buyurtma",
        customer: "Mijoz",
        amount: "Summa",
        status: "Holat",
        date: "Sana",
      },
      recentStatuses: {
        new: "Yangi",
        confirmed: "Tasdiqlangan",
        assembling: "Yig‘ilmoqda",
        delivering: "Yetkazilmoqda",
        completed: "Yakunlangan",
        cancelled: "Bekor qilingan",
      },
      recentRows: [
        { id: "1042", customer: "Dilshod R.", amount: "890000", status: "completed", date: "17-noy" },
        { id: "1041", customer: "Madina K.", amount: "1250000", status: "assembling", date: "17-noy" },
        { id: "1040", customer: "Jasur T.", amount: "450000", status: "delivering", date: "16-noy" },
        { id: "1039", customer: "Aziza M.", amount: "320000", status: "cancelled", date: "16-noy" },
        { id: "1038", customer: "Bekzod U.", amount: "670000", status: "new", date: "15-noy" },
      ],
    },
    overview: {
      kpis: [
        { key: "revenue", label: "Daromad", value: "24900000", delta: "+16%", amount: true },
        { key: "orders", label: "Buyurtmalar", value: "247", delta: "+12%" },
        { key: "customers", label: "Mijozlar", value: "186", delta: "+8%" },
        { key: "aov", label: "O‘rtacha chek", value: "100810", delta: "0%", amount: true },
      ],
      dynamicsTitle: "Daromad dinamikasi",
      dynamicsValue: "24900000",
      dynamicsDelta: "+16%",
      growthLabel: "Savdo o‘sishi",
      growthValue: "+16%",
      growthHint: "oldingi davrga nisbatan",
      repeatLabel: "Takroriy buyurtmalar",
      repeatValue: "38%",
      repeatHint: "barcha buyurtmalardan",
      conversionLabel: "Konversiya",
      conversionValue: "5.8%",
      conversionHint: "tashrif buyuruvchilardan",
      categoriesTitle: "Kategoriya bo‘yicha savdo",
      categories: [
        { label: "Quloqchinlar", percent: 32 },
        { label: "Kiyim", percent: 24 },
        { label: "Poyabzal", percent: 18 },
        { label: "Smart-soat", percent: 14 },
        { label: "Aksessuarlar", percent: 12 },
      ],
      topProductsTitle: "Top mahsulotlar",
      topViewAll: "Barcha mahsulotlar",
      topColumns: { product: "Mahsulot", qty: "Soni", revenue: "Daromad" },
      topProducts: [
        { name: "AirPods Pro", qty: 48, revenue: "4200000", tone: "#3b82f6" },
        { name: "Watch 5", qty: 36, revenue: "3600000", tone: "#0ea5e9" },
        { name: "Classic Sneakers", qty: 29, revenue: "2800000", tone: "#22c55e" },
        { name: "Oversize Hoodie", qty: 24, revenue: "1900000", tone: "#f59e0b" },
        { name: "Urban Backpack", qty: 18, revenue: "1400000", tone: "#f97316" },
      ],
    },
    products: {
      kpis: [
        { key: "sold", label: "Sotilgan mahsulot", value: "1846", delta: "+12%" },
        { key: "revenue", label: "Mahsulot daromadi", value: "24900000", delta: "+16%", amount: true },
        { key: "products", label: "Jami mahsulotlar", value: "412", delta: "0%" },
        { key: "low_stock", label: "Kam qoldiq", value: "12", delta: "0%" },
      ],
      dynamicsTitle: "Mahsulot savdo dinamikasi",
      dynamicsValue: "1846",
      dynamicsDelta: "+12%",
      categoriesTitle: "Kategoriya bo‘yicha savdo",
      categoriesTotal: "1 846 dona",
      categories: [
        { label: "Quloqchinlar", percent: 32, tone: "#3b82f6" },
        { label: "Kiyim", percent: 24, tone: "#22c55e" },
        { label: "Poyabzal", percent: 18, tone: "#f59e0b" },
        { label: "Smart-soat", percent: 14, tone: "#a855f7" },
        { label: "Aksessuarlar", percent: 12, tone: "#f97316" },
      ],
      topTitle: "Savdo bo‘yicha top mahsulotlar",
      top: [
        { name: "Wireless Headphones Pro", sold: 248, tone: "#3b82f6" },
        { name: "Watch 5", sold: 186, tone: "#0ea5e9" },
        { name: "Classic Sneakers", sold: 142, tone: "#22c55e" },
        { name: "Oversize Hoodie", sold: 118, tone: "#f59e0b" },
        { name: "Urban Backpack", sold: 96, tone: "#f97316" },
      ],
      tableTitle: "Mahsulot samaradorligi",
      tableViewAll: "Barcha mahsulotlar",
      tableTabs: {
        profitable: "Eng foydali",
        unpopular: "Eng kam mashhur",
        lowStock: "Kam qoldiq",
      },
      tableColumns: {
        product: "Mahsulot",
        sold: "Sotilgan",
        revenue: "Daromad",
        profit: "Foyda",
        margin: "Marja",
        stock: "Qoldiq",
      },
      tableRows: {
        profitable: [
          { name: "Wireless Headphones Pro", sold: 248, revenue: "4200000", profit: "1344000", margin: "32%", tone: "#3b82f6" },
          { name: "Watch 5", sold: 186, revenue: "3600000", profit: "1080000", margin: "30%", tone: "#0ea5e9" },
          { name: "Classic Sneakers", sold: 142, revenue: "2800000", profit: "700000", margin: "25%", tone: "#22c55e" },
          { name: "Oversize Hoodie", sold: 118, revenue: "1900000", profit: "456000", margin: "24%", tone: "#f59e0b" },
          { name: "Urban Backpack", sold: 96, revenue: "1400000", profit: "308000", margin: "22%", tone: "#f97316" },
        ],
        unpopular: [
          { name: "Ceramic Mug Set", sold: 12, revenue: "216000", profit: "43200", margin: "20%", tone: "#84cc16" },
          { name: "Daily Planner 2026", sold: 18, revenue: "171000", profit: "51300", margin: "30%", tone: "#14b8a6" },
          { name: "Classic Cap", sold: 24, revenue: "360000", profit: "72000", margin: "20%", tone: "#f97316" },
          { name: "Minimal Desk Lamp", sold: 28, revenue: "896000", profit: "179200", margin: "20%", tone: "#f59e0b" },
          { name: "Leather Crossbody Bag", sold: 31, revenue: "2077000", profit: "415400", margin: "20%", tone: "#ef4444" },
        ],
        lowStock: [
          { name: "Classic Cap", sold: 24, revenue: "360000", profit: "72000", margin: "20%", tone: "#f97316" },
          { name: "Leather Crossbody Bag", sold: 31, revenue: "2077000", profit: "415400", margin: "20%", tone: "#ef4444" },
          { name: "Oversize Hoodie", sold: 118, revenue: "1900000", profit: "456000", margin: "24%", tone: "#f59e0b" },
          { name: "Watch 5", sold: 186, revenue: "3600000", profit: "1080000", margin: "30%", tone: "#0ea5e9" },
          { name: "Classic Sneakers", sold: 142, revenue: "2800000", profit: "700000", margin: "25%", tone: "#22c55e" },
        ],
      },
    },
    customers: {
      kpis: [
        { key: "new", label: "Yangi mijozlar", value: "34", delta: "+21%" },
        { key: "total", label: "Jami mijozlar", value: "186", delta: "0%" },
        { key: "active", label: "Faol mijozlar", value: "96", delta: "0%" },
        { key: "spent", label: "Xaridlar summasi", value: "24900000", delta: "0%", amount: true },
      ],
      dynamicsTitle: "Mijozlarni jalb qilish dinamikasi",
      dynamicsValue: "34",
      dynamicsDelta: "+21%",
      series: { new: "Yangi", total: "Jami", active: "Faol" },
      typesTitle: "Mijoz turlari",
      typesCenter: "Jami",
      typeLabels: {
        new: "Yangi",
        active: "Faol",
        frozen: "Muzlatilgan",
        blocked: "Bloklangan",
      },
      types: [
        { label: "Yangi", percent: 18, tone: "#3b82f6" },
        { label: "Faol", percent: 52, tone: "#22c55e" },
        { label: "Muzlatilgan", percent: 6, tone: "#f59e0b" },
        { label: "Bloklangan", percent: 4, tone: "#ef4444" },
      ],
      topTitle: "Xarid summasi bo‘yicha top mijozlar",
      topViewAll: "Barcha mijozlar",
      topColumns: {
        rank: "#",
        customer: "Mijoz",
        orders: "Buyurtmalar",
        spent: "Xarid summasi",
        avg: "O‘rtacha chek",
      },
      topRows: [
        { name: "Bekzod Umarov", initials: "BU", tone: "#3b82f6", orders: 12, spent: "4850000", avg: "404167" },
        { name: "Madina Karimova", initials: "MK", tone: "#22c55e", orders: 9, spent: "3720000", avg: "413333" },
        { name: "Jasur Tursunov", initials: "JT", tone: "#f59e0b", orders: 8, spent: "2980000", avg: "372500" },
        { name: "Aziza Mirzaeva", initials: "AM", tone: "#ef4444", orders: 7, spent: "2510000", avg: "358571" },
        { name: "Dilshod Rakhimov", initials: "DR", tone: "#0ea5e9", orders: 6, spent: "2140000", avg: "356667" },
      ],
    },
  },
};

export function getAnalyticsPageCopy(locale: Locale): AnalyticsPageCopy {
  return analyticsPageCopy[locale];
}
