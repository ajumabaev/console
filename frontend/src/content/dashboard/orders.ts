import type { OrderStatusKey } from "@/content/dashboard/messages";
import type { Locale } from "@/types/landing";

export type OrdersStatusFilter = "all" | OrderStatusKey;

export type OrdersPageCopy = {
  export: string;
  searchPlaceholder: string;
  period: string;
  statusFilter: string;
  statusAll: string;
  columns: {
    id: string;
    customer: string;
    products: string;
    amount: string;
    status: string;
    date: string;
  };
  statuses: Record<OrderStatusKey, string>;
  currencySuffix: string;
  showing: string;
  showingTotal: string;
  empty: { title: string; description: string };
  selectAll: string;
  selectRow: string;
  rowActions: string;
  rows: Array<{
    id: string;
    customer: string;
    handle: string;
    amount: string;
    status: OrderStatusKey;
    date: string;
    products: Array<{ name: string; qty: number; tone: string }>;
  }>;
};

export const ordersPageCopy: Record<Locale, OrdersPageCopy> = {
  en: {
    export: "Export",
    searchPlaceholder: "Search by order or customer",
    period: "Last 7 days",
    statusFilter: "Status: All",
    statusAll: "All",
    columns: {
      id: "Order",
      customer: "Customer",
      products: "Products",
      amount: "Amount",
      status: "Status",
      date: "Date",
    },
    statuses: {
      processing: "Processing",
      completed: "Completed",
      cancelled: "Cancelled",
    },
    currencySuffix: " UZS",
    showing: "Showing {from}–{to} of {total} orders",
    showingTotal: "Showing {total} orders",
    empty: {
      title: "No orders yet",
      description: "Orders from your bot will appear here.",
    },
    selectAll: "Select all",
    selectRow: "Select order",
    rowActions: "Actions",
    rows: [
      {
        id: "#SB-1048",
        customer: "Bekzod U.",
        handle: "@bekzod_uz",
        amount: "1250000",
        status: "processing",
        date: "17 Nov, 14:22",
        products: [
          { name: "Hoodie", qty: 1, tone: "#3b82f6" },
          { name: "Cap", qty: 2, tone: "#22c55e" },
        ],
      },
      {
        id: "#SB-1047",
        customer: "Madina K.",
        handle: "@madina_k",
        amount: "890000",
        status: "completed",
        date: "17 Nov, 12:05",
        products: [{ name: "Sneakers", qty: 1, tone: "#0ea5e9" }],
      },
      {
        id: "#SB-1046",
        customer: "Jasur T.",
        handle: "@jasur_t",
        amount: "450000",
        status: "completed",
        date: "16 Nov, 19:40",
        products: [
          { name: "T-shirt", qty: 2, tone: "#f59e0b" },
          { name: "Socks", qty: 1, tone: "#64748b" },
        ],
      },
      {
        id: "#SB-1045",
        customer: "Aziza M.",
        handle: "@aziza_m",
        amount: "320000",
        status: "cancelled",
        date: "16 Nov, 11:18",
        products: [{ name: "Bag", qty: 1, tone: "#ef4444" }],
      },
      {
        id: "#SB-1044",
        customer: "Dilshod R.",
        handle: "@dilshod_r",
        amount: "2100000",
        status: "processing",
        date: "15 Nov, 21:03",
        products: [
          { name: "Jacket", qty: 1, tone: "#06b6d4" },
          { name: "Belt", qty: 1, tone: "#84cc16" },
        ],
      },
      {
        id: "#SB-1043",
        customer: "Nilufar S.",
        handle: "@nilufar_s",
        amount: "670000",
        status: "completed",
        date: "15 Nov, 16:50",
        products: [{ name: "Dress", qty: 1, tone: "#f97316" }],
      },
      {
        id: "#SB-1042",
        customer: "Oybek N.",
        handle: "@oybek_n",
        amount: "540000",
        status: "processing",
        date: "14 Nov, 09:12",
        products: [
          { name: "Watch", qty: 1, tone: "#eab308" },
          { name: "Case", qty: 1, tone: "#0891b2" },
        ],
      },
      {
        id: "#SB-1041",
        customer: "Sevara A.",
        handle: "@sevara_a",
        amount: "980000",
        status: "cancelled",
        date: "14 Nov, 08:01",
        products: [{ name: "Perfume", qty: 1, tone: "#14b8a6" }],
      },
    ],
  },
  ru: {
    export: "Экспорт",
    searchPlaceholder: "Поиск по заказу или клиенту",
    period: "Последние 7 дней",
    statusFilter: "Статус: Все",
    statusAll: "Все",
    columns: {
      id: "Заказ",
      customer: "Клиент",
      products: "Товары",
      amount: "Сумма",
      status: "Статус",
      date: "Дата",
    },
    statuses: {
      processing: "В обработке",
      completed: "Выполнен",
      cancelled: "Отменён",
    },
    currencySuffix: " сум",
    showing: "Показано {from}–{to} из {total} заказов",
    showingTotal: "Показано {total} заказов",
    empty: {
      title: "Заказов пока нет",
      description: "Заказы из вашего бота появятся здесь.",
    },
    selectAll: "Выбрать все",
    selectRow: "Выбрать заказ",
    rowActions: "Действия",
    rows: [
      {
        id: "#SB-1048",
        customer: "Бекзод У.",
        handle: "@bekzod_uz",
        amount: "1250000",
        status: "processing",
        date: "17 ноя, 14:22",
        products: [
          { name: "Худи", qty: 1, tone: "#3b82f6" },
          { name: "Кепка", qty: 2, tone: "#22c55e" },
        ],
      },
      {
        id: "#SB-1047",
        customer: "Мадина К.",
        handle: "@madina_k",
        amount: "890000",
        status: "completed",
        date: "17 ноя, 12:05",
        products: [{ name: "Кроссовки", qty: 1, tone: "#0ea5e9" }],
      },
      {
        id: "#SB-1046",
        customer: "Жасур Т.",
        handle: "@jasur_t",
        amount: "450000",
        status: "completed",
        date: "16 ноя, 19:40",
        products: [
          { name: "Футболка", qty: 2, tone: "#f59e0b" },
          { name: "Носки", qty: 1, tone: "#64748b" },
        ],
      },
      {
        id: "#SB-1045",
        customer: "Азиза М.",
        handle: "@aziza_m",
        amount: "320000",
        status: "cancelled",
        date: "16 ноя, 11:18",
        products: [{ name: "Сумка", qty: 1, tone: "#ef4444" }],
      },
      {
        id: "#SB-1044",
        customer: "Дилшод Р.",
        handle: "@dilshod_r",
        amount: "2100000",
        status: "processing",
        date: "15 ноя, 21:03",
        products: [
          { name: "Куртка", qty: 1, tone: "#06b6d4" },
          { name: "Ремень", qty: 1, tone: "#84cc16" },
        ],
      },
      {
        id: "#SB-1043",
        customer: "Нилуфар С.",
        handle: "@nilufar_s",
        amount: "670000",
        status: "completed",
        date: "15 ноя, 16:50",
        products: [{ name: "Платье", qty: 1, tone: "#f97316" }],
      },
      {
        id: "#SB-1042",
        customer: "Ойбек Н.",
        handle: "@oybek_n",
        amount: "540000",
        status: "processing",
        date: "14 ноя, 09:12",
        products: [
          { name: "Часы", qty: 1, tone: "#eab308" },
          { name: "Чехол", qty: 1, tone: "#0891b2" },
        ],
      },
      {
        id: "#SB-1041",
        customer: "Севара А.",
        handle: "@sevara_a",
        amount: "980000",
        status: "cancelled",
        date: "14 ноя, 08:01",
        products: [{ name: "Парфюм", qty: 1, tone: "#14b8a6" }],
      },
    ],
  },
  uz: {
    export: "Eksport",
    searchPlaceholder: "Buyurtma yoki mijoz bo‘yicha qidirish",
    period: "So‘nggi 7 kun",
    statusFilter: "Holat: Barchasi",
    statusAll: "Barchasi",
    columns: {
      id: "Buyurtma",
      customer: "Mijoz",
      products: "Mahsulotlar",
      amount: "Summa",
      status: "Holat",
      date: "Sana",
    },
    statuses: {
      processing: "Jarayonda",
      completed: "Bajarildi",
      cancelled: "Bekor qilindi",
    },
    currencySuffix: " so‘m",
    showing: "{from}–{to} / {total} buyurtma ko‘rsatilmoqda",
    showingTotal: "{total} ta buyurtma ko‘rsatilmoqda",
    empty: {
      title: "Hali buyurtmalar yo‘q",
      description: "Botdagi buyurtmalar shu yerda ko‘rinadi.",
    },
    selectAll: "Barchasini tanlash",
    selectRow: "Buyurtmani tanlash",
    rowActions: "Amallar",
    rows: [
      {
        id: "#SB-1048",
        customer: "Bekzod U.",
        handle: "@bekzod_uz",
        amount: "1250000",
        status: "processing",
        date: "17-noy, 14:22",
        products: [
          { name: "Hoodie", qty: 1, tone: "#3b82f6" },
          { name: "Kepka", qty: 2, tone: "#22c55e" },
        ],
      },
      {
        id: "#SB-1047",
        customer: "Madina K.",
        handle: "@madina_k",
        amount: "890000",
        status: "completed",
        date: "17-noy, 12:05",
        products: [{ name: "Krossovka", qty: 1, tone: "#0ea5e9" }],
      },
      {
        id: "#SB-1046",
        customer: "Jasur T.",
        handle: "@jasur_t",
        amount: "450000",
        status: "completed",
        date: "16-noy, 19:40",
        products: [
          { name: "Futbolka", qty: 2, tone: "#f59e0b" },
          { name: "Paypoq", qty: 1, tone: "#64748b" },
        ],
      },
      {
        id: "#SB-1045",
        customer: "Aziza M.",
        handle: "@aziza_m",
        amount: "320000",
        status: "cancelled",
        date: "16-noy, 11:18",
        products: [{ name: "Sumka", qty: 1, tone: "#ef4444" }],
      },
      {
        id: "#SB-1044",
        customer: "Dilshod R.",
        handle: "@dilshod_r",
        amount: "2100000",
        status: "processing",
        date: "15-noy, 21:03",
        products: [
          { name: "Kurtka", qty: 1, tone: "#06b6d4" },
          { name: "Kamar", qty: 1, tone: "#84cc16" },
        ],
      },
      {
        id: "#SB-1043",
        customer: "Nilufar S.",
        handle: "@nilufar_s",
        amount: "670000",
        status: "completed",
        date: "15-noy, 16:50",
        products: [{ name: "Ko‘ylak", qty: 1, tone: "#f97316" }],
      },
      {
        id: "#SB-1042",
        customer: "Oybek N.",
        handle: "@oybek_n",
        amount: "540000",
        status: "processing",
        date: "14-noy, 09:12",
        products: [
          { name: "Soat", qty: 1, tone: "#eab308" },
          { name: "G‘ilof", qty: 1, tone: "#0891b2" },
        ],
      },
      {
        id: "#SB-1041",
        customer: "Sevara A.",
        handle: "@sevara_a",
        amount: "980000",
        status: "cancelled",
        date: "14-noy, 08:01",
        products: [{ name: "Atir", qty: 1, tone: "#14b8a6" }],
      },
    ],
  },
};

export function getOrdersPageCopy(locale: Locale): OrdersPageCopy {
  return ordersPageCopy[locale];
}
