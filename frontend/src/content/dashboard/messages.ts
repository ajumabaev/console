import type { Locale } from "@/types/landing";

export type OrderStatusKey = "processing" | "completed" | "cancelled";

export type DashboardNavKey =
  | "home"
  | "orders"
  | "products"
  | "categories"
  | "customers"
  | "analytics"
  | "bot"
  | "settings";

export type PlanLabelKey = "start" | "business" | "individual";

export type DashboardCopy = {
  nav: Record<DashboardNavKey, string>;
  navOrdersBadge: string;
  plan: {
    labels: Record<PlanLabelKey, string>;
    /** Template with `{date}` placeholder. */
    activeUntil: string;
    expired: string;
    none: string;
    managePlan: string;
    successTitle: string;
    successText: string;
    successContinue: string;
  };
  header: {
    homeTitle: string;
    notifications: string;
    account: string;
    openSidebar: string;
    closeSidebar: string;
    resizeSidebar: string;
    storeSwitcher: string;
  };
  pageTitles: Record<DashboardNavKey, string>;
  pageDescriptions: Record<DashboardNavKey, string>;
  stub: {
    title: string;
    description: string;
  };
  metrics: {
    orders: { label: string; value: string; delta: string };
    revenue: { label: string; amount: string; suffix: string; delta: string };
    customers: { label: string; value: string; delta: string };
    products: { label: string; value: string };
  };
  sales: {
    title: string;
    period: string;
    chartLabels: string[];
  };
  recentOrders: {
    title: string;
    viewAll: string;
    columns: {
      id: string;
      customer: string;
      amount: string;
      status: string;
    };
    statuses: Record<OrderStatusKey, string>;
    emptyTitle: string;
    emptyDescription: string;
    rows: Array<{
      id: string;
      customer: string;
      amount: string;
      status: OrderStatusKey;
    }>;
  };
  telegramBot: {
    title: string;
    active: string;
    stopped: string;
    openBot: string;
  };
  quickActions: {
    title: string;
    addProduct: string;
    createBroadcast: string;
    configureBot: string;
  };
  conversion: {
    title: string;
    value: string;
    delta: string;
    emptyTitle: string;
    emptyDescription: string;
    funnel: {
      orders: string;
      active: string;
      paid: string;
    };
    bars: Array<{ label: string; percent: number }>;
  };
  empty: {
    chartTitle: string;
    chartDescription: string;
    listTitle: string;
    listDescription: string;
  };
  marketGate: {
    title: string;
    storeName: string;
    description: string;
    descriptionOptional: string;
    botToken: string;
    notifyTelegram: string;
    submit: string;
    showToken: string;
    hideToken: string;
    validation: {
      nameRequired: string;
      botTokenRequired: string;
      notifyTelegramRequired: string;
    };
    saveFailed: string;
  };
};

export const dashboardCopy: Record<Locale, DashboardCopy> = {
  en: {
    nav: {
      home: "Home",
      orders: "Orders",
      products: "Products",
      categories: "Categories",
      customers: "Customers",
      analytics: "Analytics",
      bot: "Telegram bot",
      settings: "Settings",
    },
    navOrdersBadge: "12",
    plan: {
      labels: {
        start: "Start",
        business: "Business",
        individual: "Individual",
      },
      activeUntil: "Active until {date}",
      expired: "Plan expired",
      none: "No active plan",
      managePlan: "Manage plan",
      successTitle: "Plan activated",
      successText: "Your subscription is active. You can continue to the dashboard.",
      successContinue: "Continue",
    },
    header: {
      homeTitle: "Home",
      notifications: "Notifications",
      account: "Account",
      openSidebar: "Show sidebar",
      closeSidebar: "Hide sidebar",
      resizeSidebar: "Resize sidebar",
      storeSwitcher: "Current store",
    },
    pageTitles: {
      home: "Home",
      orders: "Orders",
      products: "Products",
      categories: "Categories",
      customers: "Customers",
      analytics: "Analytics",
      bot: "Telegram bot",
      settings: "Account settings",
    },
    pageDescriptions: {
      home: "Store home: sales, metrics and recent orders.",
      orders: "Manage store orders and their statuses.",
      products: "Manage products, stock and catalog items.",
      categories: "Organize product categories.",
      customers: "Customer list and order history.",
      analytics: "Sales, products and customers analytics.",
      bot: "Telegram bot overview, commands and settings.",
      settings: "Account, notifications and billing.",
    },
    stub: {
      title: "Coming soon",
      description: "This section is under development and will be available in a future update.",
    },
    metrics: {
      orders: { label: "Orders", value: "247", delta: "+12%" },
      revenue: {
        label: "Revenue",
        amount: "24900000",
        suffix: " UZS",
        delta: "+16%",
      },
      customers: { label: "Customers", value: "186", delta: "+8%" },
      products: { label: "Products", value: "32" },
    },
    sales: {
      title: "Sales",
      period: "Last 7 days",
      chartLabels: ["Nov 11", "Nov 12", "Nov 13", "Nov 14", "Nov 15", "Nov 16", "Nov 17"],
    },
    recentOrders: {
      title: "Recent orders",
      viewAll: "View all",
      columns: {
        id: "Order",
        customer: "Customer",
        amount: "Amount",
        status: "Status",
      },
      statuses: {
        processing: "Processing",
        completed: "Completed",
        cancelled: "Cancelled",
      },
      emptyTitle: "No orders yet",
      emptyDescription: "New orders from your store and bot will show up here.",
      rows: [
        { id: "#SB-1042", customer: "Dilshod R.", amount: "890000", status: "processing" },
        { id: "#SB-1041", customer: "Madina K.", amount: "1250000", status: "completed" },
        { id: "#SB-1040", customer: "Jasur T.", amount: "450000", status: "completed" },
        { id: "#SB-1039", customer: "Aziza M.", amount: "320000", status: "cancelled" },
      ],
    },
    telegramBot: {
      title: "Telegram bot",
      active: "Active",
      stopped: "Stopped",
      openBot: "Open bot",
    },
    quickActions: {
      title: "Quick actions",
      addProduct: "Add product",
      createBroadcast: "Create broadcast",
      configureBot: "Configure bot",
    },
    conversion: {
      title: "Conversion",
      value: "6.4%",
      delta: "+1.2%",
      emptyTitle: "No conversion data",
      emptyDescription: "Conversion appears after the first orders in this period.",
      funnel: {
        orders: "Orders",
        active: "In progress",
        paid: "Completed",
      },
      bars: [
        { label: "Orders", percent: 100 },
        { label: "In progress", percent: 24 },
        { label: "Completed", percent: 11 },
      ],
    },
    empty: {
      chartTitle: "No data yet",
      chartDescription: "Charts fill in as sales and activity appear.",
      listTitle: "Nothing here yet",
      listDescription: "This list will fill when there is activity in the selected period.",
    },
    marketGate: {
      title: "Create your store",
      storeName: "Store name",
      description: "Description",
      descriptionOptional: "(optional)",
      botToken: "Bot token",
      notifyTelegram: "Notify Telegram username",
      submit: "Save and continue",
      showToken: "Show token",
      hideToken: "Hide token",
      validation: {
        nameRequired: "Enter a store name",
        botTokenRequired: "Enter a bot token",
        notifyTelegramRequired: "Enter a Telegram username",
      },
      saveFailed: "Could not save store setup",
    },
  },
  ru: {
    nav: {
      home: "Главная",
      orders: "Заказы",
      products: "Товары",
      categories: "Категории",
      customers: "Клиенты",
      analytics: "Аналитика",
      bot: "Telegram-бот",
      settings: "Настройки",
    },
    navOrdersBadge: "12",
    plan: {
      labels: {
        start: "Старт",
        business: "Бизнес",
        individual: "Индивидуальный",
      },
      activeUntil: "Активен до {date}",
      expired: "Тариф истёк",
      none: "Нет активного тарифа",
      managePlan: "Управлять тарифом",
      successTitle: "Тариф активирован",
      successText: "Подписка активна. Можно продолжить работу в панели.",
      successContinue: "Продолжить",
    },
    header: {
      homeTitle: "Главная",
      notifications: "Уведомления",
      account: "Аккаунт",
      openSidebar: "Показать меню",
      closeSidebar: "Скрыть меню",
      resizeSidebar: "Изменить ширину меню",
      storeSwitcher: "Текущий магазин",
    },
    pageTitles: {
      home: "Главная",
      orders: "Заказы",
      products: "Товары",
      categories: "Категории",
      customers: "Клиенты",
      analytics: "Аналитика",
      bot: "Telegram-бот",
      settings: "Настройки аккаунта",
    },
    pageDescriptions: {
      home: "Главная страница магазина: продажи, метрики и последние заказы.",
      orders: "Управление заказами и их статусами.",
      products: "Товары, остатки и каталог.",
      categories: "Категории товаров.",
      customers: "Клиенты и история заказов.",
      analytics: "Аналитика продаж, товаров и клиентов.",
      bot: "Telegram-бот: обзор, команды и настройки.",
      settings: "Аккаунт, уведомления и тариф.",
    },
    stub: {
      title: "Скоро",
      description: "Раздел в разработке и появится в одном из следующих обновлений.",
    },
    metrics: {
      orders: { label: "Заказы", value: "247", delta: "+12%" },
      revenue: {
        label: "Выручка",
        amount: "24900000",
        suffix: " сум",
        delta: "+16%",
      },
      customers: { label: "Клиенты", value: "186", delta: "+8%" },
      products: { label: "Товары", value: "32" },
    },
    sales: {
      title: "Продажи",
      period: "Последние 7 дней",
      chartLabels: ["11 ноя", "12 ноя", "13 ноя", "14 ноя", "15 ноя", "16 ноя", "17 ноя"],
    },
    recentOrders: {
      title: "Последние заказы",
      viewAll: "Все заказы",
      columns: {
        id: "Заказ",
        customer: "Покупатель",
        amount: "Сумма",
        status: "Статус",
      },
      statuses: {
        processing: "В обработке",
        completed: "Выполнен",
        cancelled: "Отменён",
      },
      emptyTitle: "Заказов пока нет",
      emptyDescription: "Здесь появятся новые заказы из магазина и бота.",
      rows: [
        { id: "#SB-1042", customer: "Дилшод Р.", amount: "890000", status: "processing" },
        { id: "#SB-1041", customer: "Мадина К.", amount: "1250000", status: "completed" },
        { id: "#SB-1040", customer: "Жасур Т.", amount: "450000", status: "completed" },
        { id: "#SB-1039", customer: "Азиза М.", amount: "320000", status: "cancelled" },
      ],
    },
    telegramBot: {
      title: "Telegram-бот",
      active: "Активен",
      stopped: "Остановлен",
      openBot: "Открыть бота",
    },
    quickActions: {
      title: "Быстрые действия",
      addProduct: "Добавить товар",
      createBroadcast: "Создать рассылку",
      configureBot: "Настроить бота",
    },
    conversion: {
      title: "Конверсия",
      value: "6,4%",
      delta: "+1,2%",
      emptyTitle: "Нет данных по конверсии",
      emptyDescription: "Конверсия появится после первых заказов за период.",
      funnel: {
        orders: "Заказы",
        active: "В работе",
        paid: "Оплачено",
      },
      bars: [
        { label: "Заказы", percent: 100 },
        { label: "В работе", percent: 24 },
        { label: "Оплачено", percent: 11 },
      ],
    },
    empty: {
      chartTitle: "Пока нет данных",
      chartDescription: "Графики заполнятся по мере продаж и активности.",
      listTitle: "Пока пусто",
      listDescription: "Список заполнится, когда появится активность за выбранный период.",
    },
    marketGate: {
      title: "Создайте магазин",
      storeName: "Название магазина",
      description: "Описание",
      descriptionOptional: "(необязательно)",
      botToken: "Токен бота",
      notifyTelegram: "Telegram для уведомлений",
      submit: "Сохранить и продолжить",
      showToken: "Показать токен",
      hideToken: "Скрыть токен",
      validation: {
        nameRequired: "Укажите название магазина",
        botTokenRequired: "Укажите токен бота",
        notifyTelegramRequired: "Укажите Telegram username",
      },
      saveFailed: "Не удалось сохранить настройки магазина",
    },
  },
  uz: {
    nav: {
      home: "Bosh sahifa",
      orders: "Buyurtmalar",
      products: "Mahsulotlar",
      categories: "Kategoriyalar",
      customers: "Mijozlar",
      analytics: "Analitika",
      bot: "Telegram-bot",
      settings: "Sozlamalar",
    },
    navOrdersBadge: "12",
    plan: {
      labels: {
        start: "Start",
        business: "Biznes",
        individual: "Individual",
      },
      activeUntil: "{date} gacha faol",
      expired: "Tarif muddati tugagan",
      none: "Faol tarif yo‘q",
      managePlan: "Tarifni boshqarish",
      successTitle: "Tarif faollashtirildi",
      successText: "Obuna faol. Dashboardga o‘tishingiz mumkin.",
      successContinue: "Davom etish",
    },
    header: {
      homeTitle: "Bosh sahifa",
      notifications: "Bildirishnomalar",
      account: "Hisob",
      openSidebar: "Menyuni ko‘rsatish",
      closeSidebar: "Menyuni yashirish",
      resizeSidebar: "Menyu kengligini o‘zgartirish",
      storeSwitcher: "Joriy do‘kon",
    },
    pageTitles: {
      home: "Bosh sahifa",
      orders: "Buyurtmalar",
      products: "Mahsulotlar",
      categories: "Kategoriyalar",
      customers: "Mijozlar",
      analytics: "Analitika",
      bot: "Telegram-bot",
      settings: "Hisob sozlamalari",
    },
    pageDescriptions: {
      home: "Do‘kon bosh sahifasi: savdo, metrikalar va so‘nggi buyurtmalar.",
      orders: "Buyurtmalar va ularning holatini boshqarish.",
      products: "Mahsulotlar, qoldiq va katalog.",
      categories: "Mahsulot kategoriyalari.",
      customers: "Mijozlar va buyurtmalar tarixi.",
      analytics: "Savdo, mahsulot va mijozlar analitikasi.",
      bot: "Telegram-bot: umumiy, buyruqlar va sozlamalar.",
      settings: "Hisob, bildirishnomalar va tarif.",
    },
    stub: {
      title: "Tez orada",
      description: "Bo‘lim ustida ish olib borilmoqda va keyingi yangilanishlarda paydo bo‘ladi.",
    },
    metrics: {
      orders: { label: "Buyurtmalar", value: "247", delta: "+12%" },
      revenue: {
        label: "Daromad",
        amount: "24900000",
        suffix: " so‘m",
        delta: "+16%",
      },
      customers: { label: "Mijozlar", value: "186", delta: "+8%" },
      products: { label: "Mahsulotlar", value: "32" },
    },
    sales: {
      title: "Savdo",
      period: "So‘nggi 7 kun",
      chartLabels: ["11-noy", "12-noy", "13-noy", "14-noy", "15-noy", "16-noy", "17-noy"],
    },
    recentOrders: {
      title: "So‘nggi buyurtmalar",
      viewAll: "Hammasi",
      columns: {
        id: "Buyurtma",
        customer: "Mijoz",
        amount: "Summa",
        status: "Holat",
      },
      statuses: {
        processing: "Jarayonda",
        completed: "Bajarildi",
        cancelled: "Bekor qilindi",
      },
      emptyTitle: "Hali buyurtmalar yo‘q",
      emptyDescription: "Do‘kon va botdan yangi buyurtmalar shu yerda ko‘rinadi.",
      rows: [
        { id: "#SB-1042", customer: "Dilshod R.", amount: "890000", status: "processing" },
        { id: "#SB-1041", customer: "Madina K.", amount: "1250000", status: "completed" },
        { id: "#SB-1040", customer: "Jasur T.", amount: "450000", status: "completed" },
        { id: "#SB-1039", customer: "Aziza M.", amount: "320000", status: "cancelled" },
      ],
    },
    telegramBot: {
      title: "Telegram-bot",
      active: "Faol",
      stopped: "To‘xtatilgan",
      openBot: "Botni ochish",
    },
    quickActions: {
      title: "Tezkor amallar",
      addProduct: "Mahsulot qo‘shish",
      createBroadcast: "Tarqatma yaratish",
      configureBot: "Botni sozlash",
    },
    conversion: {
      title: "Konversiya",
      value: "6,4%",
      delta: "+1,2%",
      emptyTitle: "Konversiya ma’lumoti yo‘q",
      emptyDescription: "Davrdagi birinchi buyurtmalardan keyin konversiya paydo bo‘ladi.",
      funnel: {
        orders: "Buyurtmalar",
        active: "Jarayonda",
        paid: "To‘langan",
      },
      bars: [
        { label: "Buyurtmalar", percent: 100 },
        { label: "Jarayonda", percent: 24 },
        { label: "To‘langan", percent: 11 },
      ],
    },
    empty: {
      chartTitle: "Hali ma’lumot yo‘q",
      chartDescription: "Savdo va faollik oshganda grafiklar to‘ldiriladi.",
      listTitle: "Hali bo‘sh",
      listDescription: "Tanlangan davrda faollik paydo bo‘lganda ro‘yxat to‘ldiriladi.",
    },
    marketGate: {
      title: "Do‘kon yarating",
      storeName: "Do‘kon nomi",
      description: "Tavsif",
      descriptionOptional: "(ixtiyoriy)",
      botToken: "Bot tokeni",
      notifyTelegram: "Bildirishnoma Telegram username",
      submit: "Saqlash va davom etish",
      showToken: "Tokenni ko‘rsatish",
      hideToken: "Tokenni yashirish",
      validation: {
        nameRequired: "Do‘kon nomini kiriting",
        botTokenRequired: "Bot tokenini kiriting",
        notifyTelegramRequired: "Telegram username kiriting",
      },
      saveFailed: "Do‘kon sozlamalarini saqlab bo‘lmadi",
    },
  },
};

export function getDashboardCopy(locale: Locale): DashboardCopy {
  return dashboardCopy[locale];
}

export const DASHBOARD_NAV_ORDER: DashboardNavKey[] = [
  "home",
  "orders",
  "products",
  "categories",
  "customers",
  "analytics",
  "bot",
  "settings",
];

export function dashboardNavHref(key: DashboardNavKey): string {
  return key === "home" ? "/dashboard" : `/dashboard/${key}`;
}