import type { Locale } from "@/types/landing";

export type CustomerStatusKey = "regular" | "active" | "inactive";

export type CustomersPageCopy = {
  searchPlaceholder: string;
  period: string;
  allCustomers: string;
  export: string;
  showing: string;
  showingTotal: string;
  /** Mobile card header, e.g. "Клиент №{id}". */
  cardTitle: string;
  empty: { title: string; description: string };
  columns: {
    customer: string;
    username: string;
    orders: string;
    spent: string;
    lastOrder: string;
    activity: string;
    status: string;
  };
  onlineBadge: string;
  offlineBadge: string;
  statuses: Record<CustomerStatusKey, string>;
  currencySuffix: string;
  selectAll: string;
  selectRow: string;
  rowActions: string;
  rows: Array<{
    id: string;
    name: string;
    username: string;
    orders: number;
    spent: string;
    lastOrder: string;
    status: CustomerStatusKey;
  }>;
};

export const customersPageCopy: Record<Locale, CustomersPageCopy> = {
  en: {
    searchPlaceholder: "Search by name, username or phone",
    period: "Last 30 days",
    allCustomers: "All customers",
    export: "Export",
    showing: "Showing {from}–{to} of {total}",
    showingTotal: "Showing {total}",
    cardTitle: "Customer №{id}",
    empty: {
      title: "No customers found",
      description: "People who start your bot will show up here.",
    },
    columns: {
      customer: "Name",
      username: "Username",
      orders: "Orders",
      spent: "Total spent",
      lastOrder: "Last order",
      activity: "Activity",
      status: "Status",
    },
    onlineBadge: "Online",
    offlineBadge: "Offline",
    statuses: {
      regular: "Regular",
      active: "Active",
      inactive: "Inactive",
    },
    currencySuffix: " UZS",
    selectAll: "Select all",
    selectRow: "Select customer",
    rowActions: "Actions",
    rows: [
      {
        id: "u1",
        name: "Bekzod Umarov",
        username: "bekzod_uz",
        orders: 12,
        spent: "4850000",
        lastOrder: "Today, 14:32",
        status: "regular",
      },
      {
        id: "u2",
        name: "Madina Karimova",
        username: "madina_k",
        orders: 5,
        spent: "2100000",
        lastOrder: "Yesterday, 19:10",
        status: "active",
      },
      {
        id: "u3",
        name: "Jasur Tursunov",
        username: "jasur_t",
        orders: 8,
        spent: "3200000",
        lastOrder: "2 days ago",
        status: "regular",
      },
      {
        id: "u4",
        name: "Aziza Mirzaeva",
        username: "aziza_m",
        orders: 1,
        spent: "320000",
        lastOrder: "5 days ago",
        status: "active",
      },
      {
        id: "u5",
        name: "Dilshod Rakhimov",
        username: "dilshod_r",
        orders: 15,
        spent: "6700000",
        lastOrder: "Today, 09:05",
        status: "regular",
      },
      {
        id: "u6",
        name: "Nilufar Saidova",
        username: "nilufar_s",
        orders: 0,
        spent: "0",
        lastOrder: "-",
        status: "inactive",
      },
      {
        id: "u7",
        name: "Oybek Nazarov",
        username: "oybek_n",
        orders: 3,
        spent: "980000",
        lastOrder: "1 week ago",
        status: "active",
      },
      {
        id: "u8",
        name: "Sevara Alieva",
        username: "sevara_a",
        orders: 2,
        spent: "540000",
        lastOrder: "3 weeks ago",
        status: "inactive",
      },
    ],
  },
  ru: {
    searchPlaceholder: "Поиск по имени, username или номеру",
    period: "Последние 30 дней",
    allCustomers: "Все клиенты",
    export: "Экспорт",
    showing: "Показано {from}–{to} из {total}",
    showingTotal: "Показано {total}",
    cardTitle: "Клиент №{id}",
    empty: {
      title: "Клиентов не найдено",
      description: "Те, кто запускает бота, появятся здесь.",
    },
    columns: {
      customer: "Имя",
      username: "Юзернейм",
      orders: "Заказы",
      spent: "Сумма покупок",
      lastOrder: "Последний заказ",
      activity: "Активность",
      status: "Статус",
    },
    onlineBadge: "Онлайн",
    offlineBadge: "Офлайн",
    statuses: {
      regular: "Постоянный",
      active: "Активный",
      inactive: "Неактивный",
    },
    currencySuffix: " сум",
    selectAll: "Выбрать все",
    selectRow: "Выбрать клиента",
    rowActions: "Действия",
    rows: [
      {
        id: "u1",
        name: "Бекзод Умаров",
        username: "bekzod_uz",
        orders: 12,
        spent: "4850000",
        lastOrder: "Сегодня, 14:32",
        status: "regular",
      },
      {
        id: "u2",
        name: "Мадина Каримова",
        username: "madina_k",
        orders: 5,
        spent: "2100000",
        lastOrder: "Вчера, 19:10",
        status: "active",
      },
      {
        id: "u3",
        name: "Жасур Турсунов",
        username: "jasur_t",
        orders: 8,
        spent: "3200000",
        lastOrder: "2 дня назад",
        status: "regular",
      },
      {
        id: "u4",
        name: "Азиза Мирзаева",
        username: "aziza_m",
        orders: 1,
        spent: "320000",
        lastOrder: "5 дней назад",
        status: "active",
      },
      {
        id: "u5",
        name: "Дилшод Рахимов",
        username: "dilshod_r",
        orders: 15,
        spent: "6700000",
        lastOrder: "Сегодня, 09:05",
        status: "regular",
      },
      {
        id: "u6",
        name: "Нилуфар Саидова",
        username: "nilufar_s",
        orders: 0,
        spent: "0",
        lastOrder: "-",
        status: "inactive",
      },
      {
        id: "u7",
        name: "Ойбек Назаров",
        username: "oybek_n",
        orders: 3,
        spent: "980000",
        lastOrder: "Неделю назад",
        status: "active",
      },
      {
        id: "u8",
        name: "Севара Алиева",
        username: "sevara_a",
        orders: 2,
        spent: "540000",
        lastOrder: "3 недели назад",
        status: "inactive",
      },
    ],
  },
  uz: {
    searchPlaceholder: "Ism, username yoki raqam bo‘yicha qidirish",
    period: "So‘nggi 30 kun",
    allCustomers: "Barcha mijozlar",
    export: "Eksport",
    showing: "{total} dan {from}–{to} ko‘rsatilmoqda",
    showingTotal: "Ko‘rsatilmoqda: {total}",
    cardTitle: "Mijoz №{id}",
    empty: {
      title: "Mijozlar topilmadi",
      description: "Botni ishga tushirganlar shu yerda ko‘rinadi.",
    },
    columns: {
      customer: "Ism",
      username: "Username",
      orders: "Buyurtmalar",
      spent: "Xaridlar summasi",
      lastOrder: "Oxirgi buyurtma",
      activity: "Faollik",
      status: "Holat",
    },
    onlineBadge: "Onlayn",
    offlineBadge: "Oflayn",
    statuses: {
      regular: "Doimiy",
      active: "Faol",
      inactive: "Nofaol",
    },
    currencySuffix: " so‘m",
    selectAll: "Barchasini tanlash",
    selectRow: "Mijozni tanlash",
    rowActions: "Amallar",
    rows: [
      {
        id: "u1",
        name: "Bekzod Umarov",
        username: "bekzod_uz",
        orders: 12,
        spent: "4850000",
        lastOrder: "Bugun, 14:32",
        status: "regular",
      },
      {
        id: "u2",
        name: "Madina Karimova",
        username: "madina_k",
        orders: 5,
        spent: "2100000",
        lastOrder: "Kecha, 19:10",
        status: "active",
      },
      {
        id: "u3",
        name: "Jasur Tursunov",
        username: "jasur_t",
        orders: 8,
        spent: "3200000",
        lastOrder: "2 kun oldin",
        status: "regular",
      },
      {
        id: "u4",
        name: "Aziza Mirzaeva",
        username: "aziza_m",
        orders: 1,
        spent: "320000",
        lastOrder: "5 kun oldin",
        status: "active",
      },
      {
        id: "u5",
        name: "Dilshod Rahimov",
        username: "dilshod_r",
        orders: 15,
        spent: "6700000",
        lastOrder: "Bugun, 09:05",
        status: "regular",
      },
      {
        id: "u6",
        name: "Nilufar Saidova",
        username: "nilufar_s",
        orders: 0,
        spent: "0",
        lastOrder: "-",
        status: "inactive",
      },
      {
        id: "u7",
        name: "Oybek Nazarov",
        username: "oybek_n",
        orders: 3,
        spent: "980000",
        lastOrder: "1 hafta oldin",
        status: "active",
      },
      {
        id: "u8",
        name: "Sevara Aliyeva",
        username: "sevara_a",
        orders: 2,
        spent: "540000",
        lastOrder: "3 hafta oldin",
        status: "inactive",
      },
    ],
  },
};

export function getCustomersPageCopy(locale: Locale): CustomersPageCopy {
  return customersPageCopy[locale];
}
