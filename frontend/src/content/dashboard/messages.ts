import type { Locale } from "@/types/landing";

export type OrderStatusKey =
  | "new"
  | "confirmed"
  | "assembling"
  | "delivering"
  | "completed"
  | "cancelled";

export type DashboardNavKey =
  | "home"
  | "orders"
  | "products"
  | "categories"
  | "customers"
  | "analytics"
  | "bot"
  | "stores"
  | "bots"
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
    paymentTitle: string;
    paymentContinue: string;
    paymentClick: string;
    paymentPayme: string;
  };
  header: {
    homeTitle: string;
    notifications: string;
    account: string;
    openSidebar: string;
    closeSidebar: string;
    resizeSidebar: string;
    storeSwitcher: string;
    /** Floating support FAB (icon-only). */
    contactSupport: string;
  };
  pageTitles: Record<DashboardNavKey, string>;
  pageDescriptions: Record<DashboardNavKey, string>;
  stub: {
    title: string;
    description: string;
  };
  errors: {
    /** Default toast when API detail is missing or systemic. */
    generic: string;
    notFound: string;
    /** Full-page / inline query failure (dashboard lists and overview). */
    loadFailed: string;
    retry: string;
  };
  metrics: {
    orders: { label: string; value: string; delta: string };
    revenue: { label: string; amount: string; suffix: string; delta: string };
    customers: { label: string; value: string; delta: string };
    visitors: { label: string; value: string; delta: string };
  };
  sales: {
    title: string;
    period: string;
    chartLabels: string[];
  };
  recentOrders: {
    title: string;
    viewAll: string;
    /** Mobile card header, e.g. "Заказ №{id}". */
    cardTitle: string;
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
      visitors: string;
      viewed: string;
      cart: string;
      ordered: string;
      completed: string;
      clientsTotalSuffix: string;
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
    /** Opens @BotFather to create/get a token. */
    getToken: string;
    continue: string;
    showToken: string;
    hideToken: string;
    paymentTitle: string;
    tabCard: string;
    tabProvider: string;
    cardNumber: string;
    holderFirstName: string;
    holderLastName: string;
    networkLabel: string;
    paymentSave: string;
    paymentSaveFailed: string;
    fillData: string;
    validation: {
      nameRequired: string;
      botTokenRequired: string;
      cardNumberRequired: string;
      cardNumberInvalid: string;
      holderFirstRequired: string;
      holderLastRequired: string;
      productNameRequired: string;
      productPriceRequired: string;
    };
    saveFailed: string;
    botTokenInvalid: string;
    botTokenInUse: string;
    botStartFailed: string;
    firstProductTitle: string;
    photo: string;
    photoAdd: string;
    photoRemove: string;
    productName: string;
    productPrice: string;
    publish: string;
    skip: string;
    productSuccessTitle: string;
    productSuccessText: string;
    openBot: string;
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
      stores: "Stores",
      bots: "Telegram bots",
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
      paymentTitle: "Payment method",
      paymentContinue: "Continue",
      paymentClick: "Click",
      paymentPayme: "Payme",
    },
    header: {
      homeTitle: "Home",
      notifications: "Notifications",
      account: "Account",
      openSidebar: "Show sidebar",
      closeSidebar: "Hide sidebar",
      resizeSidebar: "Resize sidebar",
      storeSwitcher: "Current store",
      contactSupport: "Contact",
    },
    pageTitles: {
      home: "Home",
      orders: "Orders",
      products: "Products",
      categories: "Categories",
      customers: "Customers",
      analytics: "Analytics",
      bot: "Telegram bot",
      stores: "Stores",
      bots: "Telegram bots",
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
      stores: "All stores on the platform.",
      bots: "All Telegram bots across stores.",
      settings: "Account, notifications and billing.",
    },
    stub: {
      title: "Coming soon",
      description: "This section is under development and will be available in a future update.",
    },
    errors: {
      generic: "Something went wrong",
      notFound: "Not found",
      loadFailed: "Could not load data. Please try again.",
      retry: "Try again",
    },
    metrics: {
      orders: { label: "Completed orders", value: "247", delta: "+12%" },
      revenue: {
        label: "Revenue",
        amount: "24900000",
        suffix: " UZS",
        delta: "+16%",
      },
      customers: { label: "New customers", value: "186", delta: "+8%" },
      visitors: { label: "Visitors today", value: "48", delta: "+5%" },
    },
    sales: {
      title: "Sales",
      period: "Last 7 days",
      chartLabels: ["Nov 11", "Nov 12", "Nov 13", "Nov 14", "Nov 15", "Nov 16", "Nov 17"],
    },
    recentOrders: {
      title: "Recent orders",
      viewAll: "View all",
      cardTitle: "Order №{id}",
      columns: {
        id: "Order",
        customer: "Customer",
        amount: "Amount",
        status: "Status",
      },
      statuses: {
        new: "Awaiting confirmation",
        confirmed: "Confirmed",
        assembling: "Assembling",
        delivering: "Delivering",
        completed: "Completed",
        cancelled: "Cancelled",
      },
      emptyTitle: "No orders yet",
      emptyDescription: "New orders from your store and bot will show up here.",
      rows: [
        { id: "12394930-0009", customer: "Dilshod R.", amount: "890000", status: "assembling" },
        { id: "12394930-0008", customer: "Madina K.", amount: "1250000", status: "completed" },
        { id: "12394930-0007", customer: "Jasur T.", amount: "450000", status: "completed" },
        { id: "12394930-0006", customer: "Aziza M.", amount: "320000", status: "cancelled" },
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
        visitors: "Visitors",
        viewed: "Viewed",
        cart: "Cart",
        ordered: "Checkout",
        completed: "Completed",
        clientsTotalSuffix: "total",
      },
      bars: [],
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
      getToken: "Get",
      continue: "Continue",
      showToken: "Show token",
      hideToken: "Hide token",
      paymentTitle: "Payment method",
      tabCard: "Bank card",
      tabProvider: "Payment provider",
      cardNumber: "Card number",
      holderFirstName: "First name",
      holderLastName: "Last name",
      networkLabel: "HUMO / UZCARD",
      paymentSave: "Save",
      paymentSaveFailed: "Could not save payment method",
      fillData: "Fill in the required fields",
      validation: {
        nameRequired: "Enter a store name",
        botTokenRequired: "Enter a bot token",
        cardNumberRequired: "Enter a card number",
        cardNumberInvalid: "Enter a valid card number",
        holderFirstRequired: "Enter a first name",
        holderLastRequired: "Enter a last name",
        productNameRequired: "Enter a product name",
        productPriceRequired: "Enter a price",
      },
      saveFailed: "Could not save store setup",
      botTokenInvalid: "Could not verify this bot token",
      botTokenInUse:
        "This bot token is already running in another store",
      botStartFailed: "Token saved, but the bot could not be started",
      firstProductTitle: "Add your first product",
      photo: "Photo",
      photoAdd: "Add photo",
      photoRemove: "Remove photo",
      productName: "Product name",
      productPrice: "Price",
      publish: "Publish",
      skip: "Skip",
      productSuccessTitle: "Your store is ready",
      productSuccessText: "Open the bot and start selling in Telegram.",
      openBot: "Open bot",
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
      bot: "Телеграм-бот",
      stores: "Магазины",
      bots: "Телеграм-боты",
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
      paymentTitle: "Способ оплаты",
      paymentContinue: "Продолжить",
      paymentClick: "Click",
      paymentPayme: "Payme",
    },
    header: {
      homeTitle: "Главная",
      notifications: "Уведомления",
      account: "Аккаунт",
      openSidebar: "Показать меню",
      closeSidebar: "Скрыть меню",
      resizeSidebar: "Изменить ширину меню",
      storeSwitcher: "Текущий магазин",
      contactSupport: "Связаться",
    },
    pageTitles: {
      home: "Главная",
      orders: "Заказы",
      products: "Товары",
      categories: "Категории",
      customers: "Клиенты",
      analytics: "Аналитика",
      bot: "Телеграм-бот",
      stores: "Магазины",
      bots: "Телеграм-боты",
      settings: "Настройки аккаунта",
    },
    pageDescriptions: {
      home: "Главная страница магазина: продажи, метрики и последние заказы.",
      orders: "Управление заказами и их статусами.",
      products: "Товары, остатки и каталог.",
      categories: "Категории товаров.",
      customers: "Клиенты и история заказов.",
      analytics: "Аналитика продаж, товаров и клиентов.",
      bot: "Телеграм-бот: обзор, команды и настройки.",
      stores: "Все магазины на платформе.",
      bots: "Все Telegram-боты магазинов.",
      settings: "Аккаунт, уведомления и тариф.",
    },
    stub: {
      title: "Скоро",
      description: "Раздел в разработке и появится в одном из следующих обновлений.",
    },
    errors: {
      generic: "Что-то пошло не так",
      notFound: "Не найдено",
      loadFailed: "Не удалось загрузить данные. Попробуйте ещё раз.",
      retry: "Повторить",
    },
    metrics: {
      orders: { label: "Выполненные заказы", value: "247", delta: "+12%" },
      revenue: {
        label: "Выручка",
        amount: "24900000",
        suffix: " сум",
        delta: "+16%",
      },
      customers: { label: "Новые клиенты", value: "186", delta: "+8%" },
      visitors: { label: "Посетители", value: "48", delta: "+5%" },
    },
    sales: {
      title: "Продажи",
      period: "Последние 7 дней",
      chartLabels: ["11 ноя", "12 ноя", "13 ноя", "14 ноя", "15 ноя", "16 ноя", "17 ноя"],
    },
    recentOrders: {
      title: "Последние заказы",
      viewAll: "Все заказы",
      cardTitle: "Заказ №{id}",
      columns: {
        id: "Заказ",
        customer: "Покупатель",
        amount: "Сумма",
        status: "Статус",
      },
      statuses: {
        new: "Ожидание подтверждения",
        confirmed: "Подтверждён",
        assembling: "В сборке",
        delivering: "Доставляется",
        completed: "Завершён",
        cancelled: "Отменён",
      },
      emptyTitle: "Заказов пока нет",
      emptyDescription: "Здесь появятся новые заказы из магазина и бота.",
      rows: [
        { id: "12394930-0009", customer: "Дилшод Р.", amount: "890000", status: "assembling" },
        { id: "12394930-0008", customer: "Мадина К.", amount: "1250000", status: "completed" },
        { id: "12394930-0007", customer: "Жасур Т.", amount: "450000", status: "completed" },
        { id: "12394930-0006", customer: "Азиза М.", amount: "320000", status: "cancelled" },
      ],
    },
    telegramBot: {
      title: "Телеграм-бот",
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
        visitors: "Посетители",
        viewed: "Посмотрели",
        cart: "Корзина",
        ordered: "Оформили",
        completed: "Завершено",
        clientsTotalSuffix: "всего",
      },
      bars: [],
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
      getToken: "Получить",
      continue: "Продолжить",
      showToken: "Показать токен",
      hideToken: "Скрыть токен",
      paymentTitle: "Способ оплаты",
      tabCard: "Банковская карта",
      tabProvider: "Платёжный провайдер",
      cardNumber: "Номер карты",
      holderFirstName: "Имя",
      holderLastName: "Фамилия",
      networkLabel: "HUMO / UZCARD",
      paymentSave: "Сохранить",
      paymentSaveFailed: "Не удалось сохранить способ оплаты",
      fillData: "Заполните данные",
      validation: {
        nameRequired: "Укажите название магазина",
        botTokenRequired: "Укажите токен бота",
        cardNumberRequired: "Укажите номер карты",
        cardNumberInvalid: "Укажите корректный номер карты",
        holderFirstRequired: "Укажите имя",
        holderLastRequired: "Укажите фамилию",
        productNameRequired: "Укажите название товара",
        productPriceRequired: "Укажите цену",
      },
      saveFailed: "Не удалось сохранить настройки магазина",
      botTokenInvalid: "Не удалось проверить токен бота",
      botTokenInUse:
        "Нельзя сейчас запускать: этот токен бота уже используется в другом магазине",
      botStartFailed: "Токен сохранён, но бота не удалось запустить",
      firstProductTitle: "Добавьте первый товар",
      photo: "Фото",
      photoAdd: "Добавить фото",
      photoRemove: "Удалить фото",
      productName: "Название товара",
      productPrice: "Цена",
      publish: "Опубликовать",
      skip: "Пропустить",
      productSuccessTitle: "Магазин готов",
      productSuccessText: "Откройте бота и начните продавать в Telegram.",
      openBot: "Открыть бота",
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
      stores: "Doʻkonlar",
      bots: "Telegram-botlar",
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
      paymentTitle: "To‘lov usuli",
      paymentContinue: "Davom etish",
      paymentClick: "Click",
      paymentPayme: "Payme",
    },
    header: {
      homeTitle: "Bosh sahifa",
      notifications: "Bildirishnomalar",
      account: "Hisob",
      openSidebar: "Menyuni ko‘rsatish",
      closeSidebar: "Menyuni yashirish",
      resizeSidebar: "Menyu kengligini o‘zgartirish",
      storeSwitcher: "Joriy do‘kon",
      contactSupport: "Bog‘lanish",
    },
    pageTitles: {
      home: "Bosh sahifa",
      orders: "Buyurtmalar",
      products: "Mahsulotlar",
      categories: "Kategoriyalar",
      customers: "Mijozlar",
      analytics: "Analitika",
      bot: "Telegram-bot",
      stores: "Doʻkonlar",
      bots: "Telegram-botlar",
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
      stores: "Platformadagi barcha doʻkonlar.",
      bots: "Barcha doʻkonlarning Telegram-botlari.",
      settings: "Hisob, bildirishnomalar va tarif.",
    },
    stub: {
      title: "Tez orada",
      description: "Bo‘lim ustida ish olib borilmoqda va keyingi yangilanishlarda paydo bo‘ladi.",
    },
    errors: {
      generic: "Nimadir noto‘g‘ri ketdi",
      notFound: "Topilmadi",
      loadFailed: "Ma’lumotni yuklab bo‘lmadi. Qayta urinib ko‘ring.",
      retry: "Qayta urinish",
    },
    metrics: {
      orders: { label: "Bajarilgan buyurtmalar", value: "247", delta: "+12%" },
      revenue: {
        label: "Daromad",
        amount: "24900000",
        suffix: " so‘m",
        delta: "+16%",
      },
      customers: { label: "Yangi mijozlar", value: "186", delta: "+8%" },
      visitors: { label: "Tashrif buyuruvchilar", value: "48", delta: "+5%" },
    },
    sales: {
      title: "Savdo",
      period: "So‘nggi 7 kun",
      chartLabels: ["11-noy", "12-noy", "13-noy", "14-noy", "15-noy", "16-noy", "17-noy"],
    },
    recentOrders: {
      title: "So‘nggi buyurtmalar",
      viewAll: "Hammasi",
      cardTitle: "Buyurtma №{id}",
      columns: {
        id: "Buyurtma",
        customer: "Mijoz",
        amount: "Summa",
        status: "Holat",
      },
      statuses: {
        new: "Tasdiqlash kutilmoqda",
        confirmed: "Tasdiqlangan",
        assembling: "Yig‘ilmoqda",
        delivering: "Yetkazilmoqda",
        completed: "Yakunlangan",
        cancelled: "Bekor qilindi",
      },
      emptyTitle: "Hali buyurtmalar yo‘q",
      emptyDescription: "Do‘kon va botdan yangi buyurtmalar shu yerda ko‘rinadi.",
      rows: [
        { id: "12394930-0009", customer: "Dilshod R.", amount: "890000", status: "assembling" },
        { id: "12394930-0008", customer: "Madina K.", amount: "1250000", status: "completed" },
        { id: "12394930-0007", customer: "Jasur T.", amount: "450000", status: "completed" },
        { id: "12394930-0006", customer: "Aziza M.", amount: "320000", status: "cancelled" },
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
        visitors: "Tashrif",
        viewed: "Ko‘rildi",
        cart: "Savat",
        ordered: "Rasmiylashtirdi",
        completed: "Yakunlandi",
        clientsTotalSuffix: "jami",
      },
      bars: [],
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
      getToken: "Olish",
      continue: "Davom etish",
      showToken: "Tokenni ko‘rsatish",
      hideToken: "Tokenni yashirish",
      paymentTitle: "To‘lov usuli",
      tabCard: "Bank kartasi",
      tabProvider: "To‘lov provayderi",
      cardNumber: "Karta raqami",
      holderFirstName: "Ism",
      holderLastName: "Familiya",
      networkLabel: "HUMO / UZCARD",
      paymentSave: "Saqlash",
      paymentSaveFailed: "To‘lov usulini saqlab bo‘lmadi",
      fillData: "Ma’lumotlarni to‘ldiring",
      validation: {
        nameRequired: "Do‘kon nomini kiriting",
        botTokenRequired: "Bot tokenini kiriting",
        cardNumberRequired: "Karta raqamini kiriting",
        cardNumberInvalid: "To‘g‘ri karta raqamini kiriting",
        holderFirstRequired: "Ismni kiriting",
        holderLastRequired: "Familiyani kiriting",
        productNameRequired: "Mahsulot nomini kiriting",
        productPriceRequired: "Narxni kiriting",
      },
      saveFailed: "Do‘kon sozlamalarini saqlab bo‘lmadi",
      botTokenInvalid: "Bot tokenini tekshirib bo‘lmadi",
      botTokenInUse:
        "Hozir ishga tushirib bo‘lmaydi: bu bot tokeni boshqa do‘konda ishlatilmoqda",
      botStartFailed: "Token saqlandi, lekin botni ishga tushirib bo‘lmadi",
      firstProductTitle: "Birinchi mahsulotni qo‘shing",
      photo: "Foto",
      photoAdd: "Foto qo‘shish",
      photoRemove: "Fotoni olib tashlash",
      productName: "Mahsulot nomi",
      productPrice: "Narx",
      publish: "Nashr qilish",
      skip: "O‘tkazib yuborish",
      productSuccessTitle: "Do‘kon tayyor",
      productSuccessText: "Botni oching va Telegram’da sotishni boshlang.",
      openBot: "Botni ochish",
    },
  },
};

export function getDashboardCopy(locale: Locale): DashboardCopy {
  return dashboardCopy[locale];
}

/** Merchant shell — no platform-only items (see PLATFORM_DASHBOARD_NAV_ORDER). */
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
  if (key === "home") return "/dashboard";
  if (key === "stores") return "/dashboard/stores";
  if (key === "bots") return "/dashboard/bots";
  return `/dashboard/${key}`;
}

export const PLATFORM_DASHBOARD_NAV_ORDER: DashboardNavKey[] = [
  "home",
  "orders",
  "products",
  "categories",
  "customers",
  "analytics",
  "stores",
  "bots",
  "settings",
];