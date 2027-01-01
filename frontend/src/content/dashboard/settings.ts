import type { Locale } from "@/types/landing";

export type SettingsTabKey = "account" | "notifications" | "billing";

export type InvoiceStatusKey = "paid" | "unpaid";

export type SettingsPageCopy = {
  tabs: Record<SettingsTabKey, string>;
  save: string;
  saved: string;
  saveFailed: string;
  account: {
    profileTitle: string;
    storeTitle: string;
    firstName: string;
    firstNameValue: string;
    lastName: string;
    lastNameValue: string;
    lastNameOptional: string;
    phone: string;
    phoneValue: string;
    changePhoto: string;
    changePassword: string;
    credentialsManaged: string;
    photoInvalid: string;
    photoTooLarge: string;
  };
  changePasswordModal: {
    title: string;
    current: string;
    next: string;
    confirm: string;
    save: string;
    cancel: string;
    showPassword: string;
    hidePassword: string;
    currentRequired: string;
    nextRequired: string;
    nextShort: string;
    confirmRequired: string;
    mismatch: string;
    success: string;
    wrongCurrent: string;
    saveFailed: string;
  };
  store: {
    name: string;
    nameValue: string;
    description: string;
    descriptionValue: string;
    descriptionMax: number;
  };
  notifications: {
    items: Array<{ id: string; label: string; hint: string; on: boolean }>;
  };
  billing: {
    plan: string;
    planLabels: Record<"start" | "business" | "individual", string>;
    /** Template with `{date}` placeholder. */
    activeUntil: string;
    expired: string;
    none: string;
    manage: string;
    invoices: string;
    viewAllInvoices: string;
    currencySuffix: string;
    /** Mobile card header, e.g. "Счёт №{id}". */
    cardTitle: string;
    emptyInvoices: {
      title: string;
      description: string;
    };
    columns: {
      date: string;
      type: string;
      reference: string;
      status: string;
      amount: string;
      actions: string;
    };
    statuses: Record<InvoiceStatusKey, string>;
    typeSubscription: string;
    latestBadge: string;
    rowActions: string;
    downloadInvoice: string;
    showing: string;
    showingTotal: string;
  };
};

export const settingsPageCopy: Record<Locale, SettingsPageCopy> = {
  en: {
    tabs: {
      account: "Account",
      notifications: "Notifications",
      billing: "Billing",
    },
    save: "Save changes",
    saved: "Settings saved",
    saveFailed: "Something went wrong",
    account: {
      profileTitle: "Profile",
      storeTitle: "Store information",
      firstName: "First name",
      firstNameValue: "Alexey",
      lastName: "Last name",
      lastNameValue: "Zhumabayev",
      lastNameOptional: "(optional)",
      phone: "Phone",
      phoneValue: "901234567",
      changePhoto: "Change photo",
      changePassword: "Change password",
      credentialsManaged: "Your login and password are managed by StarPay",
      photoInvalid: "Choose an image file",
      photoTooLarge: "Image must be under 5 MB",
    },
    changePasswordModal: {
      title: "Change password",
      current: "Current password",
      next: "New password",
      confirm: "Confirm password",
      save: "Save",
      cancel: "Cancel",
      showPassword: "Show password",
      hidePassword: "Hide password",
      currentRequired: "Enter your current password",
      nextRequired: "Enter a new password",
      nextShort: "Password must be at least 6 characters",
      confirmRequired: "Confirm the new password",
      mismatch: "Passwords do not match",
      success: "Password updated",
      wrongCurrent: "Current password is incorrect",
      saveFailed: "Could not update password",
    },
    store: {
      name: "Name",
      nameValue: "Console",
      description: "Description (optional)",
      descriptionValue: "Online store for electronics and accessories",
      descriptionMax: 200,
    },
    notifications: {
      items: [
        {
          id: "new_order",
          label: "New orders",
          hint: "Notify when a customer places an order",
          on: true,
        },
        {
          id: "low_stock",
          label: "Low stock",
          hint: "Alert when product stock drops below 3",
          on: true,
        },
        {
          id: "new_customer",
          label: "New customers",
          hint: "Notify when someone starts the bot",
          on: false,
        },
        {
          id: "broadcast_done",
          label: "Broadcast finished",
          hint: "Notify when a campaign completes",
          on: true,
        },
      ],
    },
    billing: {
      plan: "Current plan",
      planLabels: {
        start: "Start",
        business: "Business",
        individual: "Individual",
      },
      activeUntil: "Active until {date}",
      expired: "Plan expired",
      none: "No active plan",
      manage: "Manage plan",
      invoices: "Recent invoices",
      viewAllInvoices: "All invoices",
      currencySuffix: " UZS",
      cardTitle: "Invoice №{id}",
      emptyInvoices: {
        title: "No invoices yet",
        description: "Invoices will appear here after paid or issued subscriptions.",
      },
      columns: {
        date: "Date",
        type: "Type",
        reference: "Reference",
        status: "Status",
        amount: "Amount",
        actions: "Actions",
      },
      statuses: {
        paid: "Paid",
        unpaid: "Unpaid",
      },
      typeSubscription: "Subscription",
      latestBadge: "Latest",
      rowActions: "Invoice actions",
      downloadInvoice: "Download",
      showing: "Showing {from}–{to} of {total}",
      showingTotal: "Showing {total}",
    },
  },
  ru: {
    tabs: {
      account: "Аккаунт",
      notifications: "Уведомления",
      billing: "Тариф",
    },
    save: "Сохранить",
    saved: "Настройки сохранены",
    saveFailed: "Что-то пошло не так",
    account: {
      profileTitle: "Профиль",
      storeTitle: "Информация о магазине",
      firstName: "Имя",
      firstNameValue: "Алексей",
      lastName: "Фамилия",
      lastNameValue: "Жумабаев",
      lastNameOptional: "(необязательно)",
      phone: "Телефон",
      phoneValue: "901234567",
      changePhoto: "Сменить фото",
      changePassword: "Сменить пароль",
      credentialsManaged: "Логин и пароль меняет StarPay",
      photoInvalid: "Выберите файл изображения",
      photoTooLarge: "Размер изображения до 5 МБ",
    },
    changePasswordModal: {
      title: "Сменить пароль",
      current: "Текущий пароль",
      next: "Новый пароль",
      confirm: "Подтвердите пароль",
      save: "Сохранить",
      cancel: "Отмена",
      showPassword: "Показать пароль",
      hidePassword: "Скрыть пароль",
      currentRequired: "Введите текущий пароль",
      nextRequired: "Введите новый пароль",
      nextShort: "Пароль должен быть не короче 6 символов",
      confirmRequired: "Подтвердите новый пароль",
      mismatch: "Пароли не совпадают",
      success: "Пароль обновлён",
      wrongCurrent: "Текущий пароль неверный",
      saveFailed: "Не удалось обновить пароль",
    },
    store: {
      name: "Название",
      nameValue: "Console",
      description: "Описание (необязательно)",
      descriptionValue: "Интернет-магазин электроники и аксессуаров",
      descriptionMax: 200,
    },
    notifications: {
      items: [
        {
          id: "new_order",
          label: "Новые заказы",
          hint: "Уведомлять о каждом новом заказе",
          on: true,
        },
        {
          id: "low_stock",
          label: "Мало на складе",
          hint: "Когда остаток товара меньше 3",
          on: true,
        },
        {
          id: "new_customer",
          label: "Новые клиенты",
          hint: "Когда кто-то запускает бота",
          on: false,
        },
        {
          id: "broadcast_done",
          label: "Рассылка завершена",
          hint: "Когда кампания полностью отправлена",
          on: true,
        },
      ],
    },
    billing: {
      plan: "Текущий тариф",
      planLabels: {
        start: "Старт",
        business: "Бизнес",
        individual: "Индивидуальный",
      },
      activeUntil: "Активен до {date}",
      expired: "Тариф истёк",
      none: "Нет активного тарифа",
      manage: "Управлять тарифом",
      invoices: "Последние счета",
      viewAllInvoices: "Все счета",
      currencySuffix: " сум",
      cardTitle: "Счёт №{id}",
      emptyInvoices: {
        title: "Счетов пока нет",
        description: "Счета появятся здесь после оплаты или выставления подписки.",
      },
      columns: {
        date: "Дата",
        type: "Тип",
        reference: "Номер",
        status: "Статус",
        amount: "Сумма",
        actions: "Действия",
      },
      statuses: {
        paid: "Оплачен",
        unpaid: "Не оплачен",
      },
      typeSubscription: "Подписка",
      latestBadge: "Последний",
      rowActions: "Действия со счётом",
      downloadInvoice: "Скачать",
      showing: "Показано {from}–{to} из {total}",
      showingTotal: "Показано {total}",
    },
  },
  uz: {
    tabs: {
      account: "Hisob",
      notifications: "Bildirishnomalar",
      billing: "Tarif",
    },
    save: "Saqlash",
    saved: "Sozlamalar saqlandi",
    saveFailed: "Nimadir noto‘g‘ri ketdi",
    account: {
      profileTitle: "Profil",
      storeTitle: "Do‘kon ma’lumoti",
      firstName: "Ism",
      firstNameValue: "Alexey",
      lastName: "Familiya",
      lastNameValue: "Zhumabayev",
      lastNameOptional: "(ixtiyoriy)",
      phone: "Telefon",
      phoneValue: "901234567",
      changePhoto: "Fotosuratni almashtirish",
      changePassword: "Parolni almashtirish",
      credentialsManaged: "Login va parolni StarPay o‘zgartiradi",
      photoInvalid: "Rasm faylini tanlang",
      photoTooLarge: "Rasm hajmi 5 MB dan oshmasin",
    },
    changePasswordModal: {
      title: "Parolni almashtirish",
      current: "Joriy parol",
      next: "Yangi parol",
      confirm: "Parolni tasdiqlang",
      save: "Saqlash",
      cancel: "Bekor qilish",
      showPassword: "Parolni ko‘rsatish",
      hidePassword: "Parolni yashirish",
      currentRequired: "Joriy parolni kiriting",
      nextRequired: "Yangi parolni kiriting",
      nextShort: "Parol kamida 6 belgidan iborat bo‘lishi kerak",
      confirmRequired: "Yangi parolni tasdiqlang",
      mismatch: "Parollar mos kelmaydi",
      success: "Parol yangilandi",
      wrongCurrent: "Joriy parol noto‘g‘ri",
      saveFailed: "Parolni yangilab bo‘lmadi",
    },
    store: {
      name: "Nomi",
      nameValue: "Console",
      description: "Tavsif (ixtiyoriy)",
      descriptionValue: "Elektronika va aksessuarlar onlayn do‘koni",
      descriptionMax: 200,
    },
    notifications: {
      items: [
        {
          id: "new_order",
          label: "Yangi buyurtmalar",
          hint: "Har bir yangi buyurtmada xabar",
          on: true,
        },
        {
          id: "low_stock",
          label: "Kam qoldiq",
          hint: "Mahsulot 3 tadan kam qolganda",
          on: true,
        },
        {
          id: "new_customer",
          label: "Yangi mijozlar",
          hint: "Kimdir botni ishga tushirganda",
          on: false,
        },
        {
          id: "broadcast_done",
          label: "Tarqatma tugadi",
          hint: "Kampaniya to‘liq yuborilganda",
          on: true,
        },
      ],
    },
    billing: {
      plan: "Joriy tarif",
      planLabels: {
        start: "Start",
        business: "Biznes",
        individual: "Individual",
      },
      activeUntil: "{date} gacha faol",
      expired: "Tarif muddati tugagan",
      none: "Faol tarif yo‘q",
      manage: "Tarifni boshqarish",
      invoices: "So‘nggi hisoblar",
      viewAllInvoices: "Barcha hisoblar",
      currencySuffix: " so‘m",
      cardTitle: "Hisob №{id}",
      emptyInvoices: {
        title: "Hali hisoblar yo‘q",
        description: "Obuna to‘langandan yoki hisob chiqarilgandan keyin bu yerda ko‘rinadi.",
      },
      columns: {
        date: "Sana",
        type: "Turi",
        reference: "Raqam",
        status: "Holat",
        amount: "Summa",
        actions: "Amallar",
      },
      statuses: {
        paid: "To‘langan",
        unpaid: "To‘lanmagan",
      },
      typeSubscription: "Obuna",
      latestBadge: "Eng so‘nggi",
      rowActions: "Hisob amallari",
      downloadInvoice: "Yuklab olish",
      showing: "{total} dan {from}–{to} ko‘rsatilmoqda",
      showingTotal: "Ko‘rsatilmoqda: {total}",
    },
  },
};

export function getSettingsPageCopy(locale: Locale): SettingsPageCopy {
  return settingsPageCopy[locale];
}
