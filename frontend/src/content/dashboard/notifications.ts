import type { Locale } from "@/types/landing";

export type NotificationKind = "order" | "stock" | "customer" | "broadcast";

export type NotificationTitleKey =
  | "new_order"
  | "low_stock"
  | "new_customer"
  | "broadcast_done";

export type NotificationTitleTemplates = Record<
  NotificationTitleKey,
  string
>;

export type NotificationDetailTemplates = Record<
  NotificationTitleKey,
  string
>;

export type NotificationItem = {
  id: string;
  kind: NotificationKind;
  title: string;
  time: string;
  unread: boolean;
  important: boolean;
  avatar: string;
  tone: string;
};

export type NotificationsPanelCopy = {
  title: string;
  settings: string;
  empty: string;
  groups: {
    today: string;
    yesterday: string;
  };
  titleTemplates: NotificationTitleTemplates;
  detailTemplates: NotificationDetailTemplates;
  items: NotificationItem[];
};

const titleTemplatesEn: NotificationTitleTemplates = {
  new_order: "New order",
  low_stock: "Low stock",
  new_customer: "New customer",
  broadcast_done: "Broadcast finished",
};

const titleTemplatesRu: NotificationTitleTemplates = {
  new_order: "Новый заказ",
  low_stock: "Мало на складе",
  new_customer: "Новый клиент",
  broadcast_done: "Рассылка завершена",
};

const titleTemplatesUz: NotificationTitleTemplates = {
  new_order: "Yangi buyurtma",
  low_stock: "Kam qoldiq",
  new_customer: "Yangi mijoz",
  broadcast_done: "Tarqatma tugadi",
};

const detailTemplatesEn: NotificationDetailTemplates = {
  new_order: "{number}",
  low_stock: "{product_name}",
  new_customer: "{customer_name}",
  broadcast_done: "{name}",
};

const detailTemplatesRu: NotificationDetailTemplates = {
  new_order: "{number}",
  low_stock: "{product_name}",
  new_customer: "{customer_name}",
  broadcast_done: "{name}",
};

const detailTemplatesUz: NotificationDetailTemplates = {
  new_order: "{number}",
  low_stock: "{product_name}",
  new_customer: "{customer_name}",
  broadcast_done: "{name}",
};

/** Apply `{param}` placeholders from title_params. */
export function applyNotificationTitleTemplate(
  template: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = params[key];
    return value != null ? String(value) : match;
  });
}

const EN_PREFIX_BY_KEY: Record<
  Exclude<NotificationTitleKey, "broadcast_done">,
  { kind: NotificationKind; prefix: string; param: string }
> = {
  new_order: { kind: "order", prefix: "New order ", param: "number" },
  low_stock: { kind: "stock", prefix: "Low stock: ", param: "product_name" },
  new_customer: {
    kind: "customer",
    prefix: "New customer ",
    param: "customer_name",
  },
};

function resolveNotificationKey(item: {
  kind: NotificationKind;
  title: string;
  title_key?: string;
  title_params?: Record<string, string | number>;
}): {
  key: NotificationTitleKey | null;
  params: Record<string, string | number>;
} {
  const key = item.title_key as NotificationTitleKey | undefined;
  if (key && (key === "new_order" || key === "low_stock" || key === "new_customer" || key === "broadcast_done")) {
    return { key, params: item.title_params ?? {} };
  }

  for (const [templateKey, rule] of Object.entries(EN_PREFIX_BY_KEY) as Array<
    [
      Exclude<NotificationTitleKey, "broadcast_done">,
      (typeof EN_PREFIX_BY_KEY)[Exclude<NotificationTitleKey, "broadcast_done">],
    ]
  >) {
    if (item.kind !== rule.kind) continue;
    if (!item.title.startsWith(rule.prefix)) continue;
    const extracted = item.title.slice(rule.prefix.length).trim();
    if (!extracted) continue;
    return {
      key: templateKey,
      params: { ...(item.title_params ?? {}), [rule.param]: extracted },
    };
  }

  return { key: null, params: item.title_params ?? {} };
}

/** Short headline (no entity name / number). */
export function resolveNotificationTitle(
  item: {
    kind: NotificationKind;
    title: string;
    title_key?: string;
    title_params?: Record<string, string | number>;
  },
  templates: NotificationTitleTemplates,
): string {
  const { key } = resolveNotificationKey(item);
  if (key && key in templates) return templates[key];
  return item.title;
}

/** Detail line under the title (number, product, customer, …). */
export function resolveNotificationDetail(
  item: {
    kind: NotificationKind;
    title: string;
    title_key?: string;
    title_params?: Record<string, string | number>;
  },
  templates: NotificationDetailTemplates,
): string {
  const { key, params } = resolveNotificationKey(item);
  if (!key || !(key in templates)) return "";
  const detail = applyNotificationTitleTemplate(templates[key], params).trim();
  if (!detail || detail.includes("{")) return "";
  return detail;
}

export const notificationsPanelCopy: Record<Locale, NotificationsPanelCopy> = {
  en: {
    title: "Notifications",
    settings: "Settings",
    empty: "No notifications yet",
    groups: {
      today: "Today",
      yesterday: "Yesterday",
    },
    titleTemplates: titleTemplatesEn,
    detailTemplates: detailTemplatesEn,
    items: [
      {
        id: "n1",
        kind: "order",
        title: "New order №12394930-0015 from Bekzod U., 1 250 000 UZS",
        time: "5 minutes ago",
        unread: true,
        important: true,
        avatar: "B",
        tone: "#3b82f6",
      },
      {
        id: "n2",
        kind: "stock",
        title: "Low stock: Wireless Headphones Pro, 2 left",
        time: "1 hour ago",
        unread: true,
        important: true,
        avatar: "W",
        tone: "#f59e0b",
      },
      {
        id: "n3",
        kind: "order",
        title: "Order №12394930-0014 marked as completed",
        time: "3 hours ago",
        unread: false,
        important: false,
        avatar: "M",
        tone: "#22c55e",
      },
      {
        id: "n4",
        kind: "customer",
        title: "New customer started the bot: @madina_k",
        time: "Yesterday",
        unread: false,
        important: false,
        avatar: "M",
        tone: "#0ea5e9",
      },
      {
        id: "n5",
        kind: "broadcast",
        title: "Broadcast “Nov sale” finished: 186 delivered",
        time: "2 days ago",
        unread: false,
        important: false,
        avatar: "S",
        tone: "#a855f7",
      },
    ],
  },
  ru: {
    title: "Уведомления",
    settings: "Настройки",
    empty: "Уведомлений пока нет",
    groups: {
      today: "Сегодня",
      yesterday: "Вчера",
    },
    titleTemplates: titleTemplatesRu,
    detailTemplates: detailTemplatesRu,
    items: [
      {
        id: "n1",
        kind: "order",
        title: "Новый заказ №12394930-0015 от Бекзода У., 1 250 000 сум",
        time: "5 минут назад",
        unread: true,
        important: true,
        avatar: "Б",
        tone: "#3b82f6",
      },
      {
        id: "n2",
        kind: "stock",
        title: "Мало на складе: Беспроводные наушники Pro, осталось 2",
        time: "1 час назад",
        unread: true,
        important: true,
        avatar: "Н",
        tone: "#f59e0b",
      },
      {
        id: "n3",
        kind: "order",
        title: "Заказ №12394930-0014 отмечен выполненным",
        time: "3 часа назад",
        unread: false,
        important: false,
        avatar: "М",
        tone: "#22c55e",
      },
      {
        id: "n4",
        kind: "customer",
        title: "Новый клиент запустил бота: @madina_k",
        time: "Вчера",
        unread: false,
        important: false,
        avatar: "М",
        tone: "#0ea5e9",
      },
      {
        id: "n5",
        kind: "broadcast",
        title: "Рассылка «Ноябрьская акция» завершена: 186 доставлено",
        time: "2 дня назад",
        unread: false,
        important: false,
        avatar: "Р",
        tone: "#a855f7",
      },
    ],
  },
  uz: {
    title: "Bildirishnomalar",
    settings: "Sozlamalar",
    empty: "Hali bildirishnomalar yo‘q",
    groups: {
      today: "Bugun",
      yesterday: "Kecha",
    },
    titleTemplates: titleTemplatesUz,
    detailTemplates: detailTemplatesUz,
    items: [
      {
        id: "n1",
        kind: "order",
        title: "Yangi buyurtma №12394930-0015: Bekzod U., 1 250 000 so‘m",
        time: "5 daqiqa oldin",
        unread: true,
        important: true,
        avatar: "B",
        tone: "#3b82f6",
      },
      {
        id: "n2",
        kind: "stock",
        title: "Kam qoldiq: Simsiz quloqchin Pro, 2 ta qoldi",
        time: "1 soat oldin",
        unread: true,
        important: true,
        avatar: "Q",
        tone: "#f59e0b",
      },
      {
        id: "n3",
        kind: "order",
        title: "№12394930-0014 buyurtmasi bajarildi deb belgilandi",
        time: "3 soat oldin",
        unread: false,
        important: false,
        avatar: "M",
        tone: "#22c55e",
      },
      {
        id: "n4",
        kind: "customer",
        title: "Yangi mijoz botni ishga tushirdi: @madina_k",
        time: "Kecha",
        unread: false,
        important: false,
        avatar: "M",
        tone: "#0ea5e9",
      },
      {
        id: "n5",
        kind: "broadcast",
        title: "“Noyabr aksiya” tarqatmasi tugadi: 186 yetkazildi",
        time: "2 kun oldin",
        unread: false,
        important: false,
        avatar: "T",
        tone: "#a855f7",
      },
    ],
  },
};

export function getNotificationsPanelCopy(locale: Locale): NotificationsPanelCopy {
  return notificationsPanelCopy[locale];
}
