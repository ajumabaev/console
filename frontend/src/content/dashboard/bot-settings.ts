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
    items: Array<{ id: "payments" | "notifications" | "delivery"; label: string }>;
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
    disconnected: string;
    disconnect: string;
    changeHint: string;
  };
  deliveryModal: {
    title: string;
    freeDelivery: string;
    tashkentOnly: string;
    price: string;
    currency: string;
    priceRequired: string;
    save: string;
    cancel: string;
    fillData: string;
    saveFailed: string;
    saved: string;
  };
  copied: string;
  saved: string;
  save: string;
  changeToken: string;
  cancelToken: string;
  /** Opens @BotFather to create/get a token. */
  getToken: string;
  tokenPlaceholder: string;
  tokenInvalid: string;
  tokenInUse: string;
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
        { id: "delivery", label: "Delivery" },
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
      disconnect: "Disconnect",
      disconnected: "Notifications disconnected",
      changeHint:
        "You can change or disconnect this at any time. Binding uses your Telegram user id; @username is only for verification.",
    },
    deliveryModal: {
      title: "Delivery",
      freeDelivery: "Free delivery",
      tashkentOnly: "Courier delivery is available strictly within Tashkent.",
      price: "Price",
      currency: "UZS",
      priceRequired: "Enter a delivery price",
      save: "Save",
      cancel: "Cancel",
      fillData: "Fill in the required fields",
      saveFailed: "Could not save delivery settings",
      saved: "Delivery settings saved",
    },
    copied: "Copied",
    saved: "Saved",
    save: "Save",
    changeToken: "Change",
    cancelToken: "Cancel",
    getToken: "Get",
    tokenPlaceholder: "New bot token",
    tokenInvalid: "Could not verify this bot token",
    tokenInUse: "This bot token is already running in another store",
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
        { id: "delivery", label: "Доставка" },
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
      checkOk: "Юзернейм найден — бот может присылать уведомления",
      checkFail:
        "Сначала откройте бота и нажмите «Начать». Юзернейм должен появиться в списке клиентов",
      save: "Сохранить",
      cancel: "Отмена",
      usernameRequired: "Укажите юзернейм",
      usernameInvalid: "Укажите корректный юзернейм Telegram",
      saveFailed: "Не удалось сохранить уведомления",
      saved: "Уведомления сохранены",
      disconnect: "Отключить",
      disconnected: "Уведомления отключены",
      changeHint:
        "Можно изменить или отключить в любой момент. Привязка по Telegram ID; @username — только для проверки.",
    },
    deliveryModal: {
      title: "Доставка",
      freeDelivery: "Бесплатная доставка",
      tashkentOnly: "Курьерская доставка только строго по Ташкенту.",
      price: "Цена",
      currency: "Сум",
      priceRequired: "Укажите стоимость доставки",
      save: "Сохранить",
      cancel: "Отмена",
      fillData: "Заполните данные",
      saveFailed: "Не удалось сохранить настройки доставки",
      saved: "Настройки доставки сохранены",
    },
    copied: "Скопировано",
    saved: "Сохранено",
    save: "Сохранить",
    changeToken: "Изменить",
    cancelToken: "Отмена",
    getToken: "Получить",
    tokenPlaceholder: "Новый токен бота",
    tokenInvalid: "Не удалось проверить токен бота",
    tokenInUse:
      "Нельзя сейчас запускать: этот токен бота уже используется в другом магазине",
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
        { id: "delivery", label: "Yetkazib berish" },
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
      disconnect: "Uzish",
      disconnected: "Bildirishnomalar uzildi",
      changeHint:
        "Istalgan vaqtda o‘zgartirish yoki uzish mumkin. Bog‘lash Telegram ID bo‘yicha; @username faqat tekshiruv uchun.",
    },
    deliveryModal: {
      title: "Yetkazib berish",
      freeDelivery: "Bepul yetkazib berish",
      tashkentOnly: "Kuryer yetkazib berish faqat Toshkent bo‘yicha.",
      price: "Narx",
      currency: "So‘m",
      priceRequired: "Yetkazib berish narxini kiriting",
      save: "Saqlash",
      cancel: "Bekor qilish",
      fillData: "Ma’lumotlarni to‘ldiring",
      saveFailed: "Yetkazib berish sozlamalarini saqlab bo‘lmadi",
      saved: "Yetkazib berish sozlamalari saqlandi",
    },
    copied: "Nusxa olindi",
    saved: "Saqlandi",
    save: "Saqlash",
    changeToken: "O‘zgartirish",
    cancelToken: "Bekor qilish",
    getToken: "Olish",
    tokenPlaceholder: "Yangi bot tokeni",
    tokenInvalid: "Bot tokenini tekshirib bo‘lmadi",
    tokenInUse:
      "Hozir ishga tushirib bo‘lmaydi: bu bot tokeni boshqa do‘konda ishlatilmoqda",
    saveFailed: "Saqlab bo‘lmadi",
    profilePartial: "Saqlandi, lekin Telegram profili to‘liq sinxronlanmadi",
  },
};

export function getBotSettingsCopy(locale: Locale): BotSettingsCopy {
  return botSettingsCopy[locale];
}
