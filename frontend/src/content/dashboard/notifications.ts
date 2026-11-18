import type { Locale } from "@/types/landing";

export type NotificationKind = "order" | "stock" | "customer" | "broadcast";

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
  important: string;
  other: string;
  empty: string;
  items: NotificationItem[];
};

export const notificationsPanelCopy: Record<Locale, NotificationsPanelCopy> = {
  en: {
    title: "Notifications",
    settings: "Notification settings",
    important: "Important",
    other: "Other notifications",
    empty: "No notifications yet",
    items: [
      {
        id: "n1",
        kind: "order",
        title: "New order #SB-1048 from Bekzod U., 1 250 000 UZS",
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
        title: "Order #SB-1047 marked as completed",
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
    settings: "Настройки уведомлений",
    important: "Важное",
    other: "Другие уведомления",
    empty: "Уведомлений пока нет",
    items: [
      {
        id: "n1",
        kind: "order",
        title: "Новый заказ #SB-1048 от Бекзода У., 1 250 000 сум",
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
        title: "Заказ #SB-1047 отмечен выполненным",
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
    settings: "Bildirishnoma sozlamalari",
    important: "Muhim",
    other: "Boshqa bildirishnomalar",
    empty: "Hali bildirishnomalar yo‘q",
    items: [
      {
        id: "n1",
        kind: "order",
        title: "Yangi buyurtma #SB-1048: Bekzod U., 1 250 000 so‘m",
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
        title: "#SB-1047 buyurtmasi bajarildi deb belgilandi",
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
