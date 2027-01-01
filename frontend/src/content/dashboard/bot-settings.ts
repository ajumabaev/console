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
    chooseBot: string;
    chooseOpen: string;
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
  wallet: {
    title: string;
    mnemonic: string;
    add: string;
    empty: string;
    remove: string;
    removeTitle: string;
    removeBody: string;
    confirm: string;
    cancel: string;
    save: string;
    next: string;
    back: string;
    invalid: string;
    deriveFailed: string;
    version: string;
    address: string;
    words: string;
  };
  cards: {
    title: string;
    add: string;
    empty: string;
    remove: string;
    removeTitle: string;
    removeBody: string;
  };
  telegramAccounts: {
    title: string;
    add: string;
    username: string;
    fragment: string;
    payment: string;
    purpose: string;
    rolesInvalid: string;
    empty: string;
    remove: string;
    removeTitle: string;
    removeBody: string;
    confirm: string;
    authorize: string;
    check: string;
    logout: string;
    logoutTitle: string;
    logoutBody: string;
    logoutFailed: string;
    start: string;
    stop: string;
    monitorNeedsAuth: string;
    humo: string;
    uzcard: string;
    brandSaved: string;
    brandFailed: string;
    authorized: string;
    unauthorized: string;
    status: string;
    active: string;
    inactive: string;
    checked: string;
    fragmentWait: string;
    fragmentFailed: string;
    fragmentTimeout: string;
    cancel: string;
    phone: string;
    code: string;
    password: string;
    next: string;
    back: string;
    resend: string;
    resendSent: string;
    phoneInvalid: string;
    phoneRejected: string;
    codeInvalid: string;
    codeRejected: string;
    codeExpired: string;
    authFailed: string;
    passwordInvalid: string;
    codeHint: string;
    passwordHint: string;
    unavailable: string;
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
      nameValue: "Console Shop",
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
      chooseBot: "Choose a bot",
      chooseOpen: "Open",
      check: "Check",
      checkOk: "Username verified",
      checkFail: "Could not verify username",
      save: "Save",
      cancel: "Cancel",
      usernameRequired: "Enter a username",
      usernameInvalid: "Enter a valid Telegram username",
      saveFailed: "Could not save notifications",
      saved: "Notifications saved",
      disconnected: "Notifications disconnected",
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
    wallet: {
      title: "TON wallet",
      mnemonic: "Mnemonic",
      add: "Add wallet",
      empty: "No wallets",
      remove: "Remove",
      removeTitle: "Remove this wallet?",
      removeBody: "The wallet will be removed from the list.",
      confirm: "Confirm",
      cancel: "Cancel",
      save: "Save",
      next: "Next",
      back: "Back",
      invalid: "Enter the mnemonic",
      deriveFailed: "Could not derive addresses from this mnemonic",
      version: "Choose a version",
      address: "Choose an address",
      words: "words",
    },
    telegramAccounts: {
      title: "Telegram account",
      add: "Add account",
      username: "Username",
      fragment: "Fragment account",
      payment: "Payment monitoring",
      purpose: "Choose a purpose",
      rolesInvalid: "Select at least one role",
      empty: "No accounts",
      remove: "Remove",
      removeTitle: "Remove this account?",
      removeBody: "The account will be removed from the list.",
      confirm: "Confirm",
      authorize: "Authorize",
      check: "Check",
      logout: "Log out",
      logoutTitle: "Log out of this account?",
      logoutBody: "This account session will end.",
      logoutFailed: "Could not log out of this account",
      start: "Start",
      stop: "Stop",
      monitorNeedsAuth: "Authorize the Telegram account first",
      humo: "HUMO",
      uzcard: "Uzcard",
      brandSaved: "Payment monitoring switched",
      brandFailed: "Could not switch payment monitoring",
      authorized: "Authorized",
      unauthorized: "Not authorized",
      status: "Status",
      active: "Active",
      inactive: "Inactive",
      checked: "Checked",
      fragmentWait: "Confirm the Fragment login in Telegram",
      fragmentFailed: "Fragment did not confirm the login",
      fragmentTimeout: "Fragment did not get a confirmation in Telegram",
      cancel: "Cancel",
      phone: "Phone number",
      code: "Enter the code",
      password: "Enter the cloud password",
      next: "Next",
      back: "Back",
      resend: "Send the code again",
      resendSent: "Code sent again",
      phoneInvalid: "Enter the phone number",
      phoneRejected: "Telegram did not accept this number",
      codeInvalid: "Enter the code from Telegram",
      codeRejected: "The code was rejected. Check the digits or request a new one",
      codeExpired: "The code expired. Go back and request a new one",
      authFailed: "Could not sign in to Telegram. Try again",
      passwordInvalid: "Enter the password",
      codeHint: "Code from Telegram",
      passwordHint: "Cloud password, if it is enabled",
      unavailable: "Not available for partners yet",
    },
    cards: {
      title: "Bank cards",
      add: "Add card",
      empty: "No cards",
      remove: "Remove",
      removeTitle: "Remove this card?",
      removeBody: "The card will be removed from the list.",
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
      nameValue: "Console Shop",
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
      title: "Уведомление",
      username: "Юзернейм",
      startBotHint: "Откройте бота и нажмите «Начать», чтобы мы могли писать вам.",
      openBot: "Открыть бота",
      chooseBot: "Выберите бота",
      chooseOpen: "Открыть",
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
      disconnected: "Уведомления отключены",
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
    wallet: {
      title: "TON-кошелек",
      mnemonic: "Мнемоника",
      add: "Добавить кошелёк",
      empty: "Кошельков нет",
      remove: "Удалить",
      removeTitle: "Удалить кошелёк?",
      removeBody: "Кошелёк будет убран из списка.",
      confirm: "Подтвердить",
      cancel: "Отмена",
      save: "Сохранить",
      next: "Далее",
      back: "Назад",
      invalid: "Укажите мнемонику",
      deriveFailed: "Не удалось получить адреса из этой мнемоники",
      version: "Выберите версию",
      address: "Выберите адрес",
      words: "слов",
    },
    telegramAccounts: {
      title: "Telegram-аккаунт",
      add: "Добавить аккаунт",
      username: "Юзернейм",
      fragment: "Fragment-аккаунт",
      payment: "Мониторинг оплаты",
      purpose: "Выберите цель",
      rolesInvalid: "Выберите хотя бы одну роль",
      empty: "Аккаунтов нет",
      remove: "Удалить",
      removeTitle: "Удалить аккаунт?",
      removeBody: "Аккаунт будет убран из списка.",
      confirm: "Подтвердить",
      authorize: "Авторизация",
      check: "Проверить",
      logout: "Выйти",
      logoutTitle: "Выйти из аккаунта?",
      logoutBody: "Сессия этого аккаунта будет завершена.",
      logoutFailed: "Не удалось выйти из аккаунта",
      start: "Начать",
      stop: "Остановить",
      monitorNeedsAuth: "Сначала авторизуйте Telegram-аккаунт",
      humo: "HUMO",
      uzcard: "Uzcard",
      brandSaved: "Мониторинг оплаты переключён",
      brandFailed: "Не удалось переключить мониторинг оплаты",
      authorized: "Авторизован",
      unauthorized: "Не авторизован",
      status: "Статус",
      active: "Активен",
      inactive: "Неактивен",
      checked: "Проверено",
      fragmentWait: "Подтвердите вход Fragment в Telegram",
      fragmentFailed: "Fragment не подтвердил вход",
      fragmentTimeout: "Fragment не дождался подтверждения в Telegram",
      cancel: "Отмена",
      phone: "Номер телефона",
      code: "Введите код",
      password: "Введите облачный пароль",
      next: "Далее",
      back: "Назад",
      resend: "Отправить код снова",
      resendSent: "Код отправлен снова",
      phoneInvalid: "Укажите номер телефона",
      phoneRejected: "Telegram не принял этот номер",
      codeInvalid: "Введите код из Telegram",
      codeRejected: "Код не подошёл. Проверьте цифры или запросите новый",
      codeExpired: "Код истёк. Вернитесь и запросите новый",
      authFailed: "Не удалось войти в Telegram. Попробуйте ещё раз",
      passwordInvalid: "Укажите пароль",
      codeHint: "Код из Telegram",
      passwordHint: "Облачный пароль, если он включён",
      unavailable: "Пока недоступно для партнёров",
    },
    cards: {
      title: "Банковские карты",
      add: "Добавить карту",
      empty: "Карт нет",
      remove: "Удалить",
      removeTitle: "Удалить карту?",
      removeBody: "Карта будет убрана из списка.",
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
      nameValue: "Console Shop",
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
      chooseBot: "Botni tanlang",
      chooseOpen: "Ochish",
      check: "Tekshirish",
      checkOk: "Username tasdiqlandi",
      checkFail: "Usernameni tekshirib bo‘lmadi",
      save: "Saqlash",
      cancel: "Bekor qilish",
      usernameRequired: "Username kiriting",
      usernameInvalid: "To‘g‘ri Telegram username kiriting",
      saveFailed: "Bildirishnomalarni saqlab bo‘lmadi",
      saved: "Bildirishnomalar saqlandi",
      disconnected: "Bildirishnomalar uzildi",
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
    wallet: {
      title: "TON hamyon",
      mnemonic: "Mnemonika",
      add: "Hamyon qo‘shish",
      empty: "Hamyonlar yo‘q",
      remove: "O‘chirish",
      removeTitle: "Hamyon o‘chirilsinmi?",
      removeBody: "Hamyon ro‘yxatdan olib tashlanadi.",
      confirm: "Tasdiqlash",
      cancel: "Bekor qilish",
      save: "Saqlash",
      next: "Keyingi",
      back: "Orqaga",
      invalid: "Mnemonikani kiriting",
      deriveFailed: "Bu mnemonikadan manzillar olinmadi",
      version: "Versiyani tanlang",
      address: "Manzilni tanlang",
      words: "so‘z",
    },
    telegramAccounts: {
      title: "Telegram-akkaunt",
      add: "Akkaunt qo‘shish",
      username: "Username",
      fragment: "Fragment-akkaunt",
      payment: "To‘lov monitoringi",
      purpose: "Maqsadni tanlang",
      rolesInvalid: "Kamida bitta rolni tanlang",
      empty: "Akkauntlar yo‘q",
      remove: "O‘chirish",
      removeTitle: "Akkaunt o‘chirilsinmi?",
      removeBody: "Akkaunt ro‘yxatdan olib tashlanadi.",
      confirm: "Tasdiqlash",
      authorize: "Avtorizatsiya",
      check: "Tekshirish",
      logout: "Chiqish",
      logoutTitle: "Akkauntdan chiqilsinmi?",
      logoutBody: "Bu akkaunt sessiyasi yakunlanadi.",
      logoutFailed: "Akkauntdan chiqib bo‘lmadi",
      start: "Boshlash",
      stop: "To‘xtatish",
      monitorNeedsAuth: "Avval Telegram akkauntini avtorizatsiya qiling",
      humo: "HUMO",
      uzcard: "Uzcard",
      brandSaved: "To‘lov monitoringi almashtirildi",
      brandFailed: "To‘lov monitoringini almashtirib bo‘lmadi",
      authorized: "Avtorizatsiya qilingan",
      unauthorized: "Avtorizatsiya qilinmagan",
      status: "Holat",
      active: "Faol",
      inactive: "Faol emas",
      checked: "Tekshirildi",
      fragmentWait: "Fragment kirishini Telegramda tasdiqlang",
      fragmentFailed: "Fragment kirishni tasdiqlamadi",
      fragmentTimeout: "Fragment Telegram tasdig‘ini kutmadi",
      cancel: "Bekor qilish",
      phone: "Telefon raqami",
      code: "Kodni kiriting",
      password: "Bulut parolini kiriting",
      next: "Keyingi",
      back: "Orqaga",
      resend: "Kodni qayta yuborish",
      resendSent: "Kod qayta yuborildi",
      phoneInvalid: "Telefon raqamini kiriting",
      phoneRejected: "Telegram bu raqamni qabul qilmadi",
      codeInvalid: "Telegramdan kelgan kodni kiriting",
      codeRejected: "Kod mos kelmadi. Raqamlarni tekshiring yoki yangisini so‘rang",
      codeExpired: "Kod muddati tugadi. Orqaga qaytib, yangisini so‘rang",
      authFailed: "Telegramga kirib bo‘lmadi. Qayta urinib ko‘ring",
      passwordInvalid: "Parolni kiriting",
      codeHint: "Telegramdagi kod",
      passwordHint: "Bulut paroli, agar u yoqilgan bo‘lsa",
      unavailable: "Hamkorlar uchun hozircha mavjud emas",
    },
    cards: {
      title: "Bank kartalari",
      add: "Karta qo‘shish",
      empty: "Kartalar yo‘q",
      remove: "O‘chirish",
      removeTitle: "Karta o‘chirilsinmi?",
      removeBody: "Karta ro‘yxatdan olib tashlanadi.",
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
