import type { Locale } from "@/types/landing";

export type BotBroadcastStatusKey = "draft" | "scheduled" | "sending" | "sent" | "failed";

export type BotBroadcastsCopy = {
  add: string;
  searchPlaceholder: string;
  selectAll: string;
  selectRow: string;
  rowActions: string;
  /** Mobile card header, e.g. "Рассылка №{id}". */
  cardTitle: string;
  statusFilterAll: string;
  statuses: Record<BotBroadcastStatusKey, string>;
  empty: { title: string; description: string };
  emptyFilter: { title: string; description: string };
  columns: {
    title: string;
    audience: string;
    delivered: string;
    status: string;
    date: string;
  };
  rows: Array<{
    id: string;
    title: string;
    audience: string;
    delivered: string;
    status: BotBroadcastStatusKey;
    date: string;
  }>;
};

const rowsEn: BotBroadcastsCopy["rows"] = [
  {
    id: "b1",
    title: "November sale",
    audience: "All users",
    delivered: "186 / 210",
    status: "sent",
    date: "17 Nov 2026",
  },
  {
    id: "b2",
    title: "New arrivals",
    audience: "Active 30d",
    delivered: "0 / 420",
    status: "scheduled",
    date: "20 Nov 2026",
  },
  {
    id: "b3",
    title: "Cart reminder",
    audience: "Cart abandoned",
    delivered: "64 / 88",
    status: "sending",
    date: "18 Nov 2026",
  },
  {
    id: "b4",
    title: "Weekend promo draft",
    audience: "VIP",
    delivered: "0 / 24",
    status: "draft",
    date: "16 Nov 2026",
  },
  {
    id: "b5",
    title: "Stock alert retry",
    audience: "All users",
    delivered: "12 / 210",
    status: "failed",
    date: "15 Nov 2026",
  },
];

const rowsRu: BotBroadcastsCopy["rows"] = [
  {
    id: "b1",
    title: "Ноябрьская акция",
    audience: "Все пользователи",
    delivered: "186 / 210",
    status: "sent",
    date: "17 ноя 2026",
  },
  {
    id: "b2",
    title: "Новые поступления",
    audience: "Активные 30д",
    delivered: "0 / 420",
    status: "scheduled",
    date: "20 ноя 2026",
  },
  {
    id: "b3",
    title: "Напоминание о корзине",
    audience: "Брошенная корзина",
    delivered: "64 / 88",
    status: "sending",
    date: "18 ноя 2026",
  },
  {
    id: "b4",
    title: "Черновик выходных",
    audience: "VIP",
    delivered: "0 / 24",
    status: "draft",
    date: "16 ноя 2026",
  },
  {
    id: "b5",
    title: "Повтор уведомления о стоке",
    audience: "Все пользователи",
    delivered: "12 / 210",
    status: "failed",
    date: "15 ноя 2026",
  },
];

const rowsUz: BotBroadcastsCopy["rows"] = [
  {
    id: "b1",
    title: "Noyabr aksiya",
    audience: "Barcha foydalanuvchilar",
    delivered: "186 / 210",
    status: "sent",
    date: "17-noy 2026",
  },
  {
    id: "b2",
    title: "Yangi kelganlar",
    audience: "Faol 30k",
    delivered: "0 / 420",
    status: "scheduled",
    date: "20-noy 2026",
  },
  {
    id: "b3",
    title: "Savat eslatmasi",
    audience: "Tashlab ketilgan savat",
    delivered: "64 / 88",
    status: "sending",
    date: "18-noy 2026",
  },
  {
    id: "b4",
    title: "Dam olish qoralamasi",
    audience: "VIP",
    delivered: "0 / 24",
    status: "draft",
    date: "16-noy 2026",
  },
  {
    id: "b5",
    title: "Qoldiq bildirishnomasini qayta",
    audience: "Barcha foydalanuvchilar",
    delivered: "12 / 210",
    status: "failed",
    date: "15-noy 2026",
  },
];

export const botBroadcastsCopy: Record<Locale, BotBroadcastsCopy> = {
  en: {
    add: "New broadcast",
    searchPlaceholder: "Search broadcasts",
    selectAll: "Select all broadcasts",
    selectRow: "Select broadcast",
    rowActions: "Actions",
    cardTitle: "Broadcast №{id}",
    statusFilterAll: "All statuses",
    statuses: {
      draft: "Draft",
      scheduled: "Scheduled",
      sending: "Sending",
      sent: "Sent",
      failed: "Failed",
    },
    empty: {
      title: "No broadcasts yet",
      description: "Create a broadcast to reach users.",
    },
    emptyFilter: {
      title: "No matches",
      description: "Try another search or filter.",
    },
    columns: {
      title: "Broadcast",
      audience: "Audience",
      delivered: "Delivered",
      status: "Status",
      date: "Date",
    },
    rows: rowsEn,
  },
  ru: {
    add: "Новая рассылка",
    searchPlaceholder: "Поиск рассылок",
    selectAll: "Выбрать все рассылки",
    selectRow: "Выбрать рассылку",
    rowActions: "Действия",
    cardTitle: "Рассылка №{id}",
    statusFilterAll: "Все статусы",
    statuses: {
      draft: "Черновик",
      scheduled: "Запланирована",
      sending: "Отправляется",
      sent: "Отправлена",
      failed: "Ошибка",
    },
    empty: {
      title: "Рассылок пока нет",
      description: "Создайте рассылку для пользователей.",
    },
    emptyFilter: {
      title: "Ничего не найдено",
      description: "Измените поиск или фильтр.",
    },
    columns: {
      title: "Рассылка",
      audience: "Аудитория",
      delivered: "Доставлено",
      status: "Статус",
      date: "Дата",
    },
    rows: rowsRu,
  },
  uz: {
    add: "Yangi tarqatma",
    searchPlaceholder: "Tarqatmalarni qidirish",
    selectAll: "Barcha tarqatmalarni tanlash",
    selectRow: "Tarqatmani tanlash",
    rowActions: "Amallar",
    cardTitle: "Tarqatma №{id}",
    statusFilterAll: "Barcha statuslar",
    statuses: {
      draft: "Qoralama",
      scheduled: "Rejalashtirilgan",
      sending: "Yuborilmoqda",
      sent: "Yuborildi",
      failed: "Xato",
    },
    empty: {
      title: "Hali tarqatmalar yo‘q",
      description: "Foydalanuvchilarga tarqatma yarating.",
    },
    emptyFilter: {
      title: "Hech narsa topilmadi",
      description: "Qidiruv yoki filtrni o‘zgartiring.",
    },
    columns: {
      title: "Tarqatma",
      audience: "Auditoriya",
      delivered: "Yetkazildi",
      status: "Status",
      date: "Sana",
    },
    rows: rowsUz,
  },
};

export function getBotBroadcastsCopy(locale: Locale): BotBroadcastsCopy {
  return botBroadcastsCopy[locale];
}
