import type { Locale } from "@/types/landing";

export type BotTabKey = "overview" | "commands" | "broadcasts" | "settings";
export type BotSeriesKey = "messages" | "users" | "orders";
export type BotCommandStatusKey = "active" | "disabled";

export type BotPageCopy = {
  tabs: Record<BotTabKey, string>;
  series: Record<BotSeriesKey, string>;
  kpis: Array<{ key: string; label: string; value: string; delta: string }>;
  activityTitle: string;
  activityValue: string;
  activityDelta: string;
  chartLabels: string[];
  botName: string;
  active: string;
  degraded: string;
  stopped: string;
  startBot: string;
  stopBot: string;
  startedToast: string;
  stoppedToast: string;
  startFailed: string;
  stopFailed: string;
  profilePartial: string;
  /** Shown under bot status when Telegram sync is degraded. */
  telegramIssueLabel: string;
  usernameLabel: string;
  tokenLabel: string;
  tokenMasked: string;
  openBot: string;
  openBotHref: string;
  copied: string;
  copyUsername: string;
  copyToken: string;
  commandsTitle: string;
  commands: Array<{ name: string; percent: number }>;
  commandsPage: {
    add: string;
    searchPlaceholder: string;
    selectAll: string;
    selectRow: string;
    rowActions: string;
    /** Mobile card header, e.g. "Команда №{id}". */
    cardTitle: string;
    empty: { title: string; description: string };
    emptyFilter: { title: string; description: string };
    statusFilterAll: string;
    statuses: Record<BotCommandStatusKey, string>;
    columns: {
      command: string;
      description: string;
      usage: string;
      conversion: string;
      status: string;
    };
    rows: Array<{
      id: string;
      name: string;
      description: string;
      usage: number;
      conversion: string;
      status: BotCommandStatusKey;
    }>;
  };
  eventsTitle: string;
  events: Array<{ title: string; time: string }>;
  eventOrder: string;
  eventCustomer: string;
  eventBroadcast: string;
  eventKinds: Record<"order" | "customer" | "broadcast", string>;
  eventGroups: { today: string; yesterday: string };
  stubSoon: string;
  empty: {
    chartTitle: string;
    chartDescription: string;
    commands: { title: string; description: string };
    events: { title: string; description: string };
  };
};

const commandRowsEn: BotPageCopy["commandsPage"]["rows"] = [
  {
    id: "cmd-start",
    name: "/start",
    description: "Hello",
    usage: 1486,
    conversion: "18.4%",
    status: "active",
  },
  {
    id: "cmd-catalog",
    name: "/catalog",
    description: "Show the product catalog",
    usage: 1124,
    conversion: "12.1%",
    status: "active",
  },
  {
    id: "cmd-cart",
    name: "/cart",
    description: "Open the current cart",
    usage: 842,
    conversion: "24.6%",
    status: "active",
  },
  {
    id: "cmd-orders",
    name: "/orders",
    description: "Show customer orders",
    usage: 654,
    conversion: "9.8%",
    status: "active",
  },
  {
    id: "cmd-help",
    name: "/help",
    description: "Show help and support contacts",
    usage: 418,
    conversion: "3.2%",
    status: "active",
  },
  {
    id: "cmd-promo",
    name: "/promo",
    description: "Show current promotions",
    usage: 96,
    conversion: "1.1%",
    status: "disabled",
  },
];

const commandRowsRu: BotPageCopy["commandsPage"]["rows"] = [
  {
    id: "cmd-start",
    name: "/start",
    description: "Привет",
    usage: 1486,
    conversion: "18,4%",
    status: "active",
  },
  {
    id: "cmd-catalog",
    name: "/catalog",
    description: "Показать каталог товаров",
    usage: 1124,
    conversion: "12,1%",
    status: "active",
  },
  {
    id: "cmd-cart",
    name: "/cart",
    description: "Открыть текущую корзину",
    usage: 842,
    conversion: "24,6%",
    status: "active",
  },
  {
    id: "cmd-orders",
    name: "/orders",
    description: "Показать заказы клиента",
    usage: 654,
    conversion: "9,8%",
    status: "active",
  },
  {
    id: "cmd-help",
    name: "/help",
    description: "Справка и контакты поддержки",
    usage: 418,
    conversion: "3,2%",
    status: "active",
  },
  {
    id: "cmd-promo",
    name: "/promo",
    description: "Показать текущие акции",
    usage: 96,
    conversion: "1,1%",
    status: "disabled",
  },
];

const commandRowsUz: BotPageCopy["commandsPage"]["rows"] = [
  {
    id: "cmd-start",
    name: "/start",
    description: "Salom",
    usage: 1486,
    conversion: "18,4%",
    status: "active",
  },
  {
    id: "cmd-catalog",
    name: "/catalog",
    description: "Mahsulot katalogini ko‘rsatish",
    usage: 1124,
    conversion: "12,1%",
    status: "active",
  },
  {
    id: "cmd-cart",
    name: "/cart",
    description: "Joriy savatni ochish",
    usage: 842,
    conversion: "24,6%",
    status: "active",
  },
  {
    id: "cmd-orders",
    name: "/orders",
    description: "Mijoz buyurtmalarini ko‘rsatish",
    usage: 654,
    conversion: "9,8%",
    status: "active",
  },
  {
    id: "cmd-help",
    name: "/help",
    description: "Yordam va qo‘llab-quvvatlash kontaktlari",
    usage: 418,
    conversion: "3,2%",
    status: "active",
  },
  {
    id: "cmd-promo",
    name: "/promo",
    description: "Joriy aksiyalarni ko‘rsatish",
    usage: 96,
    conversion: "1,1%",
    status: "disabled",
  },
];

export const botPageCopy: Record<Locale, BotPageCopy> = {
  en: {
    tabs: {
      overview: "Overview",
      commands: "Commands",
      broadcasts: "Broadcasts",
      settings: "Settings",
    },
    series: {
      messages: "Messages",
      users: "Users",
      orders: "Orders",
    },
    kpis: [
      { key: "users", label: "Users", value: "4,862", delta: "+12%" },
      { key: "messages", label: "Messages", value: "28,430", delta: "+18%" },
      { key: "orders", label: "Orders", value: "247", delta: "+12%" },
      { key: "conversion", label: "Conversion", value: "5.1%", delta: "+0.7 p.p." },
    ],
    activityTitle: "Bot activity",
    activityValue: "28,430 messages",
    activityDelta: "+18%",
    chartLabels: ["Oct 18", "Oct 25", "Nov 1", "Nov 8", "Nov 17"],
    botName: "Telegram bot",
    active: "Active",
    degraded: "Degraded",
    stopped: "Stopped",
    startBot: "Start",
    stopBot: "Stop",
    startedToast: "Bot started",
    stoppedToast: "Bot stopped",
    startFailed: "Failed to start bot",
    stopFailed: "Failed to stop bot",
    profilePartial: "Bot is running, but Telegram profile sync is incomplete",
    telegramIssueLabel: "Telegram",
    usernameLabel: "Username",
    tokenLabel: "Token",
    tokenMasked: "••••••••••••••••••••",
    openBot: "Open bot",
    openBotHref: "https://t.me/storebox_bot",
    copied: "Copied",
    copyUsername: "Copy username",
    copyToken: "Copy token",
    commandsTitle: "Popular commands",
    commands: [
      { name: "/start", percent: 32 },
      { name: "/catalog", percent: 24 },
      { name: "/cart", percent: 18 },
      { name: "/orders", percent: 14 },
      { name: "/help", percent: 12 },
    ],
    commandsPage: {
      add: "Add command",
      searchPlaceholder: "Search commands",
      selectAll: "Select all commands",
      selectRow: "Select command",
      rowActions: "Actions",
      cardTitle: "Command №{id}",
      empty: {
        title: "No commands yet",
        description: "Commands appear after bot setup.",
      },
      emptyFilter: {
        title: "No matches",
        description: "Try another search or filter.",
      },
      statusFilterAll: "All statuses",
      statuses: { active: "Active", disabled: "Disabled" },
      columns: {
        command: "Command",
        description: "Description",
        usage: "Usage",
        conversion: "Conversion",
        status: "Status",
      },
      rows: commandRowsEn,
    },
    eventsTitle: "Recent events",
    events: [],
    eventOrder: "New order {ref}",
    eventCustomer: "New user {ref}",
    eventBroadcast: "Broadcast: {ref}",
    eventKinds: {
      order: "New order",
      customer: "New user",
      broadcast: "Broadcast",
    },
    eventGroups: {
      today: "Today",
      yesterday: "Yesterday",
    },
    stubSoon: "This section is coming soon.",
    empty: {
      chartTitle: "No activity yet",
      chartDescription: "Charts fill after first users and orders.",
      commands: {
        title: "No popular commands",
        description: "Usage appears after users run commands.",
      },
      events: {
        title: "No events yet",
        description: "Orders and users show up here.",
      },
    },
  },
  ru: {
    tabs: {
      overview: "Обзор",
      commands: "Команды",
      broadcasts: "Рассылки",
      settings: "Настройки",
    },
    series: {
      messages: "Сообщения",
      users: "Пользователи",
      orders: "Заказы",
    },
    kpis: [
      { key: "users", label: "Пользователи", value: "4 862", delta: "+12%" },
      { key: "messages", label: "Сообщения", value: "28 430", delta: "+18%" },
      { key: "orders", label: "Заказы", value: "247", delta: "+12%" },
      { key: "conversion", label: "Конверсия", value: "5,1%", delta: "+0,7 п.п." },
    ],
    activityTitle: "Активность бота",
    activityValue: "28 430 сообщений",
    activityDelta: "+18%",
    chartLabels: ["18 окт", "25 окт", "1 ноя", "8 ноя", "17 ноя"],
    botName: "Телеграм-бот",
    active: "Активен",
    degraded: "Ограничен",
    stopped: "Остановлен",
    startBot: "Запустить",
    stopBot: "Остановить",
    startedToast: "Бот запущен",
    stoppedToast: "Бот остановлен",
    startFailed: "Не удалось запустить бота",
    stopFailed: "Не удалось остановить бота",
    profilePartial: "Бот работает, но профиль Телеграм синхронизирован не полностью",
    telegramIssueLabel: "Телеграм",
    usernameLabel: "Юзернейм",
    tokenLabel: "Токен",
    tokenMasked: "••••••••••••••••••••",
    openBot: "Открыть бота",
    openBotHref: "https://t.me/storebox_bot",
    copied: "Скопировано",
    copyUsername: "Копировать юзернейм",
    copyToken: "Копировать токен",
    commandsTitle: "Популярные команды",
    commands: [
      { name: "/start", percent: 32 },
      { name: "/catalog", percent: 24 },
      { name: "/cart", percent: 18 },
      { name: "/orders", percent: 14 },
      { name: "/help", percent: 12 },
    ],
    commandsPage: {
      add: "Добавить команду",
      searchPlaceholder: "Поиск команд",
      selectAll: "Выбрать все команды",
      selectRow: "Выбрать команду",
      rowActions: "Действия",
      cardTitle: "Команда №{id}",
      empty: {
        title: "Команд пока нет",
        description: "Появятся после настройки бота.",
      },
      emptyFilter: {
        title: "Ничего не найдено",
        description: "Измените поиск или фильтр.",
      },
      statusFilterAll: "Все статусы",
      statuses: { active: "Активна", disabled: "Отключена" },
      columns: {
        command: "Команда",
        description: "Описание",
        usage: "Использование",
        conversion: "Конверсия",
        status: "Статус",
      },
      rows: commandRowsRu,
    },
    eventsTitle: "Последние события",
    events: [],
    eventOrder: "Новый заказ {ref}",
    eventCustomer: "Новый пользователь {ref}",
    eventBroadcast: "Рассылка: {ref}",
    eventKinds: {
      order: "Новый заказ",
      customer: "Новый пользователь",
      broadcast: "Рассылка",
    },
    eventGroups: {
      today: "Сегодня",
      yesterday: "Вчера",
    },
    stubSoon: "Раздел скоро будет доступен.",
    empty: {
      chartTitle: "Пока нет активности",
      chartDescription: "Графики появятся после первых пользователей и заказов.",
      commands: {
        title: "Нет популярных команд",
        description: "Статистика появится после использования.",
      },
      events: {
        title: "Нет событий",
        description: "Заказы и пользователи появятся здесь.",
      },
    },
  },
  uz: {
    tabs: {
      overview: "Umumiy",
      commands: "Buyruqlar",
      broadcasts: "Tarqatmalar",
      settings: "Sozlamalar",
    },
    series: {
      messages: "Xabarlar",
      users: "Foydalanuvchilar",
      orders: "Buyurtmalar",
    },
    kpis: [
      { key: "users", label: "Foydalanuvchilar", value: "4 862", delta: "+12%" },
      { key: "messages", label: "Xabarlar", value: "28 430", delta: "+18%" },
      { key: "orders", label: "Buyurtmalar", value: "247", delta: "+12%" },
      { key: "conversion", label: "Konversiya", value: "5,1%", delta: "+0,7 f.o." },
    ],
    activityTitle: "Bot faolligi",
    activityValue: "28 430 ta xabar",
    activityDelta: "+18%",
    chartLabels: ["18-okt", "25-okt", "1-noy", "8-noy", "17-noy"],
    botName: "Telegram-bot",
    active: "Faol",
    degraded: "Cheklangan",
    stopped: "To‘xtatilgan",
    startBot: "Ishga tushirish",
    stopBot: "To‘xtatish",
    startedToast: "Bot ishga tushdi",
    stoppedToast: "Bot to‘xtatildi",
    startFailed: "Botni ishga tushirib bo‘lmadi",
    stopFailed: "Botni to‘xtatib bo‘lmadi",
    profilePartial: "Bot ishlayapti, lekin Telegram profili to‘liq sinxronlanmadi",
    telegramIssueLabel: "Telegram",
    usernameLabel: "Username",
    tokenLabel: "Token",
    tokenMasked: "••••••••••••••••••••",
    openBot: "Botni ochish",
    openBotHref: "https://t.me/storebox_bot",
    copied: "Nusxa olindi",
    copyUsername: "Usernameni nusxalash",
    copyToken: "Tokenni nusxalash",
    commandsTitle: "Mashhur buyruqlar",
    commands: [
      { name: "/start", percent: 32 },
      { name: "/catalog", percent: 24 },
      { name: "/cart", percent: 18 },
      { name: "/orders", percent: 14 },
      { name: "/help", percent: 12 },
    ],
    commandsPage: {
      add: "Buyruq qo‘shish",
      searchPlaceholder: "Buyruqlarni qidirish",
      selectAll: "Barcha buyruqlarni tanlash",
      selectRow: "Buyruqni tanlash",
      rowActions: "Amallar",
      cardTitle: "Buyruq №{id}",
      empty: {
        title: "Hali buyruqlar yo‘q",
        description: "Bot sozlangandan keyin chiqadi.",
      },
      emptyFilter: {
        title: "Hech narsa topilmadi",
        description: "Qidiruv yoki filtrni o‘zgartiring.",
      },
      statusFilterAll: "Barcha statuslar",
      statuses: { active: "Faol", disabled: "O‘chirilgan" },
      columns: {
        command: "Buyruq",
        description: "Tavsif",
        usage: "Foydalanish",
        conversion: "Konversiya",
        status: "Status",
      },
      rows: commandRowsUz,
    },
    eventsTitle: "So‘nggi hodisalar",
    events: [],
    eventOrder: "Yangi buyurtma {ref}",
    eventCustomer: "Yangi foydalanuvchi {ref}",
    eventBroadcast: "Tarqatma: {ref}",
    eventKinds: {
      order: "Yangi buyurtma",
      customer: "Yangi foydalanuvchi",
      broadcast: "Tarqatma",
    },
    eventGroups: {
      today: "Bugun",
      yesterday: "Kecha",
    },
    stubSoon: "Bu bo‘lim tez orada chiqadi.",
    empty: {
      chartTitle: "Hali faollik yo‘q",
      chartDescription: "Grafklar birinchi foydalanuvchidan keyin.",
      commands: {
        title: "Mashhur buyruqlar yo‘q",
        description: "Statistika foydalanishdan keyin.",
      },
      events: {
        title: "Hodisalar yo‘q",
        description: "Buyurtma va foydalanuvchilar shu yerda.",
      },
    },
  },
};

export function getBotPageCopy(locale: Locale): BotPageCopy {
  return botPageCopy[locale];
}
