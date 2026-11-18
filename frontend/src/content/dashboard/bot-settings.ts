import type { Locale } from "@/types/landing";

export type BotSettingsCopy = {
  general: {
    title: string;
    name: string;
    nameValue: string;
    username: string;
    usernameValue: string;
    usernameHint: string;
    description: string;
    descriptionValue: string;
    token: string;
    tokenValue: string;
    tokenMasked: string;
    showToken: string;
    hideToken: string;
    copyToken: string;
  };
  welcome: {
    title: string;
    value: string;
    maxLength: number;
  };
  integrations: {
    title: string;
    connected: string;
    open: string;
    items: Array<{ id: string; label: string }>;
  };
  copied: string;
  saved: string;
  save: string;
  changeToken: string;
  cancelToken: string;
  tokenPlaceholder: string;
  saveFailed: string;
  profilePartial: string;
};

export const botSettingsCopy: Record<Locale, BotSettingsCopy> = {
  en: {
    general: {
      title: "General settings",
      name: "Bot name",
      nameValue: "StoreBox Shop",
      username: "Username",
      usernameValue: "storebox_bot",
      usernameHint: "Synced from Telegram. Not editable here.",
      description: "Description",
      descriptionValue: "Online store in Telegram. Catalog, cart and checkout in one place.",
      token: "Bot token",
      tokenValue: "7123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw",
      tokenMasked: "••••••••••••••••••••",
      showToken: "Show token",
      hideToken: "Hide token",
      copyToken: "Copy token",
    },
    welcome: {
      title: "Welcome message",
      value:
        "Hello! 👋\nWelcome to our store.\nBrowse the catalog, add items to the cart and place an order right in the bot.",
      maxLength: 4096,
    },
    integrations: {
      title: "Integrations",
      connected: "Connected",
      open: "Open",
      items: [
        { id: "payments", label: "Payments" },
        { id: "notifications", label: "Notifications" },
      ],
    },
    copied: "Copied",
    saved: "Saved",
    save: "Save",
    changeToken: "Change",
    cancelToken: "Cancel",
    tokenPlaceholder: "New bot token",
    saveFailed: "Failed to save",
    profilePartial: "Saved, but Telegram profile sync is incomplete",
  },
  ru: {
    general: {
      title: "Основные настройки",
      name: "Название бота",
      nameValue: "StoreBox Shop",
      username: "Username",
      usernameValue: "storebox_bot",
      usernameHint: "Синхронизируется с Telegram. Здесь нельзя изменить.",
      description: "Описание",
      descriptionValue: "Онлайн-магазин в Telegram. Каталог, корзина и оформление заказа в одном месте.",
      token: "Токен бота",
      tokenValue: "7123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw",
      tokenMasked: "••••••••••••••••••••",
      showToken: "Показать токен",
      hideToken: "Скрыть токен",
      copyToken: "Копировать токен",
    },
    welcome: {
      title: "Приветственное сообщение",
      value:
        "Здравствуйте! 👋\nДобро пожаловать в наш магазин.\nСмотрите каталог, добавляйте товары в корзину и оформляйте заказ прямо в боте.",
      maxLength: 4096,
    },
    integrations: {
      title: "Интеграции",
      connected: "Подключено",
      open: "Открыть",
      items: [
        { id: "payments", label: "Платежи" },
        { id: "notifications", label: "Уведомления" },
      ],
    },
    copied: "Скопировано",
    saved: "Сохранено",
    save: "Сохранить",
    changeToken: "Изменить",
    cancelToken: "Отмена",
    tokenPlaceholder: "Новый токен бота",
    saveFailed: "Не удалось сохранить",
    profilePartial: "Сохранено, но профиль Telegram синхронизирован не полностью",
  },
  uz: {
    general: {
      title: "Asosiy sozlamalar",
      name: "Bot nomi",
      nameValue: "StoreBox Shop",
      username: "Username",
      usernameValue: "storebox_bot",
      usernameHint: "Telegramdan sinxronlanadi. Bu yerda o‘zgartirib bo‘lmaydi.",
      description: "Tavsif",
      descriptionValue: "Telegramdagi onlayn do‘kon. Katalog, savat va buyurtma bir joyda.",
      token: "Bot tokeni",
      tokenValue: "7123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw",
      tokenMasked: "••••••••••••••••••••",
      showToken: "Tokenni ko‘rsatish",
      hideToken: "Tokenni yashirish",
      copyToken: "Tokenni nusxalash",
    },
    welcome: {
      title: "Xush kelibsiz xabari",
      value:
        "Assalomu alaykum! 👋\nDo‘konimizga xush kelibsiz.\nKatalogni ko‘ring, savatga qo‘shing va buyurtmani botda rasmiylashtiring.",
      maxLength: 4096,
    },
    integrations: {
      title: "Integratsiyalar",
      connected: "Ulangan",
      open: "Ochish",
      items: [
        { id: "payments", label: "To‘lovlar" },
        { id: "notifications", label: "Bildirishnomalar" },
      ],
    },
    copied: "Nusxa olindi",
    saved: "Saqlandi",
    save: "Saqlash",
    changeToken: "O‘zgartirish",
    cancelToken: "Bekor qilish",
    tokenPlaceholder: "Yangi bot tokeni",
    saveFailed: "Saqlab bo‘lmadi",
    profilePartial: "Saqlandi, lekin Telegram profili to‘liq sinxronlanmadi",
  },
};

export function getBotSettingsCopy(locale: Locale): BotSettingsCopy {
  return botSettingsCopy[locale];
}
