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
    copyUsername: string;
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
    notConnected: string;
    open: string;
    items: Array<{ id: "payments" | "notifications"; label: string }>;
  };
  paymentsModal: {
    title: string;
    tabCard: string;
    tabProvider: string;
    cardNumber: string;
    holderFirstName: string;
    holderLastName: string;
    networkLabel: string;
    save: string;
    cancel: string;
    saveFailed: string;
    saved: string;
    fillData: string;
    validation: {
      cardNumberRequired: string;
      cardNumberInvalid: string;
      holderFirstRequired: string;
      holderLastRequired: string;
    };
  };
  notificationsModal: {
    title: string;
    username: string;
    startBotHint: string;
    openBot: string;
    check: string;
    checkOk: string;
    checkFail: string;
    save: string;
    cancel: string;
    usernameRequired: string;
    usernameInvalid: string;
    saveFailed: string;
    saved: string;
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
      copyUsername: "Copy username",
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
      notConnected: "Not set",
      open: "Open",
      items: [
        { id: "payments", label: "Payments" },
        { id: "notifications", label: "Notifications" },
      ],
    },
    paymentsModal: {
      title: "Payment method",
      tabCard: "Bank card",
      tabProvider: "Payment provider",
      cardNumber: "Card number",
      holderFirstName: "First name",
      holderLastName: "Last name",
      networkLabel: "HUMO / UZCARD",
      save: "Save",
      cancel: "Cancel",
      saveFailed: "Could not save payment method",
      saved: "Payment method saved",
      fillData: "Fill in the required fields",
      validation: {
        cardNumberRequired: "Enter a card number",
        cardNumberInvalid: "Enter a valid card number",
        holderFirstRequired: "Enter a first name",
        holderLastRequired: "Enter a last name",
      },
    },
    notificationsModal: {
      title: "Configure notification",
      username: "Username",
      startBotHint: "Open the bot and press Start so we can reach you.",
      openBot: "Open bot",
      check: "Check",
      checkOk: "Username verified",
      checkFail: "Could not verify username",
      save: "Save",
      cancel: "Cancel",
      usernameRequired: "Enter a username",
      usernameInvalid: "Enter a valid Telegram username",
      saveFailed: "Could not save notifications",
      saved: "Notifications saved",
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
      username: "Юзернейм",
      usernameValue: "storebox_bot",
      usernameHint: "Синхронизируется с Телеграм. Здесь нельзя изменить.",
      description: "Описание",
      descriptionValue: "Онлайн-магазин в Телеграм. Каталог, корзина и оформление заказа в одном месте.",
      token: "Токен бота",
      tokenValue: "7123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw",
      tokenMasked: "••••••••••••••••••••",
      showToken: "Показать токен",
      hideToken: "Скрыть токен",
      copyUsername: "Копировать юзернейм",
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
      notConnected: "Не задано",
      open: "Открыть",
      items: [
        { id: "payments", label: "Платежи" },
        { id: "notifications", label: "Уведомления" },
      ],
    },
    paymentsModal: {
      title: "Способ оплаты",
      tabCard: "Банковская карта",
      tabProvider: "Платёжный провайдер",
      cardNumber: "Номер карты",
      holderFirstName: "Имя",
      holderLastName: "Фамилия",
      networkLabel: "HUMO / UZCARD",
      save: "Сохранить",
      cancel: "Отмена",
      saveFailed: "Не удалось сохранить способ оплаты",
      saved: "Способ оплаты сохранён",
      fillData: "Заполните данные",
      validation: {
        cardNumberRequired: "Укажите номер карты",
        cardNumberInvalid: "Укажите корректный номер карты",
        holderFirstRequired: "Укажите имя",
        holderLastRequired: "Укажите фамилию",
      },
    },
    notificationsModal: {
      title: "Настроить уведомление",
      username: "Юзернейм",
      startBotHint: "Откройте бота и нажмите «Начать», чтобы мы могли писать вам.",
      openBot: "Открыть бота",
      check: "Проверить",
      checkOk: "Юзернейм подтверждён",
      checkFail: "Не удалось проверить юзернейм",
      save: "Сохранить",
      cancel: "Отмена",
      usernameRequired: "Укажите юзернейм",
      usernameInvalid: "Укажите корректный юзернейм Telegram",
      saveFailed: "Не удалось сохранить уведомления",
      saved: "Уведомления сохранены",
    },
    copied: "Скопировано",
    saved: "Сохранено",
    save: "Сохранить",
    changeToken: "Изменить",
    cancelToken: "Отмена",
    tokenPlaceholder: "Новый токен бота",
    saveFailed: "Не удалось сохранить",
    profilePartial: "Сохранено, но профиль Телеграм синхронизирован не полностью",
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
      copyUsername: "Usernameni nusxalash",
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
      notConnected: "Belgilanmagan",
      open: "Ochish",
      items: [
        { id: "payments", label: "To‘lovlar" },
        { id: "notifications", label: "Bildirishnomalar" },
      ],
    },
    paymentsModal: {
      title: "To‘lov usuli",
      tabCard: "Bank kartasi",
      tabProvider: "To‘lov provayderi",
      cardNumber: "Karta raqami",
      holderFirstName: "Ism",
      holderLastName: "Familiya",
      networkLabel: "HUMO / UZCARD",
      save: "Saqlash",
      cancel: "Bekor qilish",
      saveFailed: "To‘lov usulini saqlab bo‘lmadi",
      saved: "To‘lov usuli saqlandi",
      fillData: "Ma’lumotlarni to‘ldiring",
      validation: {
        cardNumberRequired: "Karta raqamini kiriting",
        cardNumberInvalid: "To‘g‘ri karta raqamini kiriting",
        holderFirstRequired: "Ismni kiriting",
        holderLastRequired: "Familiyani kiriting",
      },
    },
    notificationsModal: {
      title: "Bildirishnomani sozlash",
      username: "Username",
      startBotHint: "Botni ochib «Boshlash» bosing — shunda sizga yozishimiz mumkin.",
      openBot: "Botni ochish",
      check: "Tekshirish",
      checkOk: "Username tasdiqlandi",
      checkFail: "Usernameni tekshirib bo‘lmadi",
      save: "Saqlash",
      cancel: "Bekor qilish",
      usernameRequired: "Username kiriting",
      usernameInvalid: "To‘g‘ri Telegram username kiriting",
      saveFailed: "Bildirishnomalarni saqlab bo‘lmadi",
      saved: "Bildirishnomalar saqlandi",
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
