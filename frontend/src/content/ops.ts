import type { Locale } from "@/types/landing";
import type { OpsAction } from "@/types/ops";

export type OpsCopy = {
  projects: { all: string; starpay: string; bitz: string };
  nav: { home: string; orders: string; customers: string; settings: string };
  sidebar: { open: string; close: string; resize: string };
  stats: {
    ordersToday: string;
    revenueToday: string;
    inProgress: string;
    completedToday: string;
  };
  orders: { title: string; empty: string; search: string; open: string };
  customers: {
    title: string;
    empty: string;
    search: string;
    blocked: string;
    frozen: string;
    active: string;
    profile: string;
    info: string;
    online: string;
    offline: string;
    avg: string;
    frequency: string;
    frequencyUnit: string;
    joined: string;
    lastSeen: string;
  };
  home: {
    orders: string;
    revenue: string;
    customers: string;
    visitors: string;
    sales: string;
    recent: string;
    viewAll: string;
    conversion: string;
    funnelOrders: string;
    funnelPaid: string;
    funnelProgress: string;
    funnelCompleted: string;
    bot: {
      title: string;
      active: string;
      maintenance: string;
      open: string;
    };
  };
  order: {
    actions: Record<OpsAction, string>;
    confirm: string;
    saved: string;
    dismiss: string;
    confirmBody: string;
    modalConfirm: string;
    prompts: Record<"process" | "complete" | "freeze" | "unfreeze", { title: string; description: string }>;
    customer: string;
    payment: string;
  };
  forbidden: string;
  retry: string;
  copied: string;
  columns: {
    number: string;
    status: string;
    amount: string;
    client: string;
    counterparty: string;
    date: string;
    username: string;
    telegram: string;
    orders: string;
    spent: string;
    lastOrder: string;
    activity: string;
    type: string;
    product: string;
    coin: string;
    destination: string;
    period: string;
  };
  assetTypes: Record<string, string>;
  statuses: Record<string, string>;
  pager: { showing: string; showingTotal: string; statusAll: string };
};

const ru: OpsCopy = {
  projects: { all: "Все проекты", starpay: "StarPay", bitz: "Bitz" },
  nav: { home: "Главная", orders: "Заказы", customers: "Клиенты", settings: "Настройки" },
  sidebar: { open: "Показать меню", close: "Скрыть меню", resize: "Изменить ширину меню" },
  stats: {
    ordersToday: "Заказы сегодня",
    revenueToday: "Выручка сегодня",
    inProgress: "В работе",
    completedToday: "Завершено сегодня",
  },
  orders: {
    title: "Заказы",
    empty: "Заказов нет",
    search: "Поиск по номеру, клиенту или получателю",
    open: "Открыть",
  },
  customers: {
    title: "Клиенты",
    empty: "Клиентов нет",
    search: "Поиск по имени, юзернейму или номеру",
    blocked: "Заблокирован",
    frozen: "Заморожен",
    active: "Активен",
    profile: "Профиль",
    info: "Информация",
    online: "Онлайн",
    offline: "Офлайн",
    avg: "Средний чек",
    frequency: "Частота",
    frequencyUnit: "{days} дн.",
    joined: "Регистрация",
    lastSeen: "Был в сети",
  },
  home: {
    orders: "Выполненные заказы",
    revenue: "Выручка",
    customers: "Новые клиенты",
    visitors: "Посетители",
    sales: "Продажи",
    recent: "Последние заказы",
    viewAll: "Все заказы",
    conversion: "Конверсия",
    funnelOrders: "Заказы",
    funnelPaid: "Оплачены",
    funnelProgress: "В работе",
    funnelCompleted: "Завершены",
    bot: {
      title: "Телеграм-бот",
      active: "Активен",
      maintenance: "В технике",
      open: "Открыть бота",
    },
  },
  order: {
    actions: {
      process: "Обработать",
      complete: "Отметить выполненным",
      freeze: "Заморозить",
      unfreeze: "Разморозить",
    },
    confirm: "Нажмите ещё раз",
    saved: "Заказ обновлён",
    dismiss: "Отмена",
    confirmBody: "Подтвердите действие с заказом.",
    modalConfirm: "Подтвердить",
    prompts: {
      process: { title: "Обработать заказ?", description: "Заказ уйдёт в обработку." },
      complete: { title: "Отметить заказ выполненным?", description: "Premium на 1 месяц будет закрыт вручную." },
      freeze: { title: "Заморозить заказ?", description: "Обработка остановится, пока заказ не разморозят." },
      unfreeze: { title: "Разморозить заказ?", description: "Заказ вернётся к прежнему статусу." },
    },
    customer: "Клиент",
    payment: "Оплата",
  },
  forbidden: "Этот проект вам недоступен",
  retry: "Повторить",
  copied: "Скопировано",
  columns: {
    number: "Заказ",
    status: "Статус",
    amount: "Сумма",
    client: "Клиент",
    counterparty: "Получатель",
    date: "Дата",
    username: "Юзернейм",
    telegram: "Telegram",
    orders: "Заказы",
    spent: "Сумма покупок",
    lastOrder: "Последний заказ",
    activity: "Активность",
    type: "Тип",
    product: "Товар",
    coin: "Монета",
    destination: "Адрес назначения",
    period: "Период",
  },
  assetTypes: {
    STARS: "Звезды",
    PREMIUM: "Premium",
    GIFTS: "Подарки",
    NFT: "NFT",
    USDT: "USDT",
    TON: "TON",
  },
  statuses: {
    pending_payment: "Ожидает оплату",
    paid: "Оплачен",
    processing: "Обработка",
    completed: "Завершён",
    failed: "Ошибка",
    frozen: "Заморожен",
    cancelled: "Отменён",
  },
  pager: {
    showing: "Показано {from}–{to} из {total}",
    showingTotal: "Показано {total}",
    statusAll: "Все",
  },
};

const en: OpsCopy = {
  ...ru,
  projects: { all: "All projects", starpay: "StarPay", bitz: "Bitz" },
  nav: { home: "Home", orders: "Orders", customers: "Clients", settings: "Settings" },
  sidebar: { open: "Show sidebar", close: "Hide sidebar", resize: "Resize sidebar" },
  stats: {
    ordersToday: "Orders today",
    revenueToday: "Revenue today",
    inProgress: "In progress",
    completedToday: "Completed today",
  },
  orders: { title: "Orders", empty: "No orders", search: "Search by number, client, or recipient", open: "Open" },
  customers: {
    title: "Clients",
    empty: "No clients",
    search: "Search by name, username, or number",
    blocked: "Blocked",
    frozen: "Frozen",
    active: "Active",
    profile: "Profile",
    info: "Information",
    online: "Online",
    offline: "Offline",
    avg: "Average check",
    frequency: "Frequency",
    frequencyUnit: "{days} d",
    joined: "Joined",
    lastSeen: "Last seen",
  },
  home: {
    orders: "Completed orders",
    revenue: "Revenue",
    customers: "New clients",
    visitors: "Visitors",
    sales: "Sales",
    recent: "Recent orders",
    viewAll: "View all",
    conversion: "Conversion",
    funnelOrders: "Orders",
    funnelPaid: "Paid",
    funnelProgress: "In progress",
    funnelCompleted: "Completed",
    bot: {
      title: "Telegram bot",
      active: "Active",
      maintenance: "Maintenance",
      open: "Open bot",
    },
  },
  order: {
    actions: {
      process: "Process",
      complete: "Mark completed",
      freeze: "Freeze",
      unfreeze: "Unfreeze",
    },
    confirm: "Click again",
    saved: "Order updated",
    dismiss: "Cancel",
    confirmBody: "Confirm this order action.",
    modalConfirm: "Confirm",
    prompts: {
      process: { title: "Process this order?", description: "The order will move into processing." },
      complete: { title: "Mark this order completed?", description: "The 1-month Premium order will be closed by hand." },
      freeze: { title: "Freeze this order?", description: "Processing stops until the order is unfrozen." },
      unfreeze: { title: "Unfreeze this order?", description: "The order returns to its previous status." },
    },
    customer: "Client",
    payment: "Payment",
  },
  forbidden: "You cannot open this project",
  retry: "Retry",
  copied: "Copied",
  columns: {
    number: "Order",
    status: "Status",
    amount: "Amount",
    client: "Client",
    counterparty: "Recipient",
    date: "Date",
    username: "Username",
    telegram: "Telegram",
    orders: "Orders",
    spent: "Total spent",
    lastOrder: "Last order",
    activity: "Activity",
    type: "Type",
    product: "Product",
    coin: "Coin",
    destination: "Destination address",
    period: "Period",
  },
  assetTypes: {
    STARS: "Stars",
    PREMIUM: "Premium",
    GIFTS: "Gifts",
    NFT: "NFT",
    USDT: "USDT",
    TON: "TON",
  },
  statuses: {
    pending_payment: "Pending payment",
    paid: "Paid",
    processing: "Processing",
    completed: "Completed",
    failed: "Failed",
    frozen: "Frozen",
    cancelled: "Cancelled",
  },
  pager: {
    showing: "Showing {from}–{to} of {total}",
    showingTotal: "Showing {total}",
    statusAll: "All",
  },
};

const uz: OpsCopy = {
  ...en,
  projects: { all: "Barcha loyihalar", starpay: "StarPay", bitz: "Bitz" },
  nav: { home: "Bosh sahifa", orders: "Buyurtmalar", customers: "Mijozlar", settings: "Sozlamalar" },
  sidebar: {
    open: "Menyuni ko‘rsatish",
    close: "Menyuni yashirish",
    resize: "Menyu kengligini o‘zgartirish",
  },
  stats: {
    ordersToday: "Bugungi buyurtmalar",
    revenueToday: "Bugungi tushum",
    inProgress: "Jarayonda",
    completedToday: "Bugun yakunlangan",
  },
  orders: { title: "Buyurtmalar", empty: "Buyurtma yo‘q", search: "Raqam, mijoz yoki oluvchi bo‘yicha qidirish", open: "Ochish" },
  customers: {
    title: "Mijozlar",
    empty: "Mijoz yo‘q",
    search: "Ism, username yoki raqam bo‘yicha qidirish",
    blocked: "Bloklangan",
    frozen: "Muzlatilgan",
    active: "Faol",
    profile: "Profil",
    info: "Ma’lumot",
    online: "Onlayn",
    offline: "Oflayn",
    avg: "O‘rtacha chek",
    frequency: "Chastota",
    frequencyUnit: "{days} kun",
    joined: "Ro‘yxatdan o‘tgan",
    lastSeen: "Oxirgi tashrif",
  },
  home: {
    orders: "Yakunlangan buyurtmalar",
    revenue: "Tushum",
    customers: "Yangi mijozlar",
    visitors: "Tashriflar",
    sales: "Savdo",
    recent: "So‘nggi buyurtmalar",
    viewAll: "Barchasi",
    conversion: "Konversiya",
    funnelOrders: "Buyurtmalar",
    funnelPaid: "To‘langan",
    funnelProgress: "Jarayonda",
    funnelCompleted: "Yakunlangan",
    bot: {
      title: "Telegram-bot",
      active: "Faol",
      maintenance: "Texnik ishlar",
      open: "Botni ochish",
    },
  },
  columns: { ...en.columns, number: "Buyurtma", coin: "Tanga", destination: "Manzil", period: "Muddat" },
  assetTypes: { ...en.assetTypes, STARS: "Yulduzlar", GIFTS: "Sovg‘alar" },
  order: {
    actions: {
      process: "O‘tkazish",
      complete: "Bajarilgan deb belgilash",
      freeze: "Muzlatish",
      unfreeze: "Muzlatishni yechish",
    },
    confirm: "Yana bosing",
    saved: "Buyurtma yangilandi",
    dismiss: "Bekor",
    confirmBody: "Buyurtma harakatini tasdiqlang.",
    modalConfirm: "Tasdiqlash",
    prompts: {
      process: { title: "Buyurtmani qayta ishlash?", description: "Buyurtma qayta ishlashga o‘tadi." },
      complete: { title: "Buyurtmani bajarilgan deb belgilash?", description: "1 oylik Premium buyurtmasi qo‘lda yopiladi." },
      freeze: { title: "Buyurtmani muzlatish?", description: "Qayta ishlash muzlatish yechilguncha to‘xtaydi." },
      unfreeze: { title: "Muzlatishni yechish?", description: "Buyurtma avvalgi holatiga qaytadi." },
    },
    customer: "Mijoz",
    payment: "To‘lov",
  },
  forbidden: "Bu loyiha sizga yopiq",
  retry: "Qayta",
  copied: "Nusxa olindi",
  statuses: {
    pending_payment: "To‘lov kutilmoqda",
    paid: "To‘langan",
    processing: "Qayta ishlanmoqda",
    completed: "Yakunlangan",
    failed: "Xato",
    frozen: "Muzlatilgan",
    cancelled: "Bekor qilingan",
  },
  pager: {
    showing: "{total} dan {from}–{to} ko‘rsatilmoqda",
    showingTotal: "Ko‘rsatilmoqda: {total}",
    statusAll: "Barchasi",
  },
};

const copy: Record<Locale, OpsCopy> = { en, ru, uz };

export function getOpsCopy(locale: Locale): OpsCopy {
  return copy[locale];
}
