import type { CustomerStatusKey } from "@/content/dashboard/customers";
import type { OrderStatusKey } from "@/content/dashboard/messages";
import type { Locale } from "@/types/landing";

export type CustomerEditTabKey = "orders" | "activity" | "sessions";

export type CustomerActivityKindKey =
  | "order_created"
  | "order_viewed"
  | "product_viewed"
  | "checkout"
  | "login"
  | "category_viewed"
  | "page_viewed";

export type CustomerEditCopy = {
  title: string;
  titleWithId: string;
  profile: {
    title: string;
    name: string;
    username: string;
    status: string;
  };
  stats: {
    orders: string;
    spent: string;
    avgCheck: string;
    frequency: string;
    frequencyUnit: string;
    empty: string;
  };
  tabs: Record<CustomerEditTabKey, string>;
  orders: {
    title: string;
    statusAll: string;
    empty: string;
    emptyDescription: string;
    loadFailed: string;
    showing: string;
    showingTotal: string;
    /** Mobile card header, e.g. "Заказ №{id}". */
    cardTitle: string;
    columns: {
      number: string;
      date: string;
      items: string;
      itemsCount: string;
      total: string;
      status: string;
    };
  };
  activity: {
    title: string;
    allKinds: string;
    kinds: Record<CustomerActivityKindKey, string>;
    titles: Record<CustomerActivityKindKey, string>;
    groups: {
      today: string;
      yesterday: string;
    };
    empty: string;
    emptyDescription: string;
    loadFailed: string;
    showing: string;
    showingTotal: string;
  };
  sessions: {
    title: string;
    empty: string;
    emptyDescription: string;
    loadFailed: string;
    showing: string;
    showingTotal: string;
    activeBadge: string;
    durationMinutes: string;
    durationHours: string;
    /** Mobile card header, e.g. "Сессия №{id}". */
    cardTitle: string;
    columns: {
      device: string;
      ip: string;
      location: string;
      started: string;
      ended: string;
      duration: string;
    };
  };
  info: {
    title: string;
    phone: string;
    phoneEmpty: string;
    device: string;
    lastLogin: string;
    joined: string;
    location: string;
    locationEmpty: string;
  };
  statuses: Record<CustomerStatusKey, string>;
  orderStatuses: Record<OrderStatusKey, string>;
  currencySuffix: string;
  loadFailed: string;
  notFound: string;
  actions: {
    freeze: string;
    unfreeze: string;
    block: string;
    unblock: string;
    cancel: string;
    modalConfirm: string;
    success: string;
    failed: string;
  };
  confirm: {
    freeze: { title: string; description: string; success: string };
    unfreeze: { title: string; description: string; success: string };
    block: { title: string; description: string; success: string };
    unblock: { title: string; description: string; success: string };
  };
};

export const CUSTOMER_ACTIVITY_KIND_ORDER: CustomerActivityKindKey[] = [
  "order_created",
  "order_viewed",
  "checkout",
  "product_viewed",
  "category_viewed",
  "page_viewed",
  "login",
];

export const customerEditCopy: Record<Locale, CustomerEditCopy> = {
  en: {
    title: "Customer",
    titleWithId: "Customer №{id}",
    profile: {
      title: "Information",
      name: "Client",
      username: "Username",
      status: "Status",
    },
    stats: {
      orders: "Total orders",
      spent: "Total spent",
      avgCheck: "Average check",
      frequency: "Order interval",
      frequencyUnit: "{days} days",
      empty: "—",
    },
    tabs: {
      orders: "Orders",
      activity: "Activity",
      sessions: "Sessions",
    },
    orders: {
      title: "Order history",
      statusAll: "All",
      empty: "No orders yet",
      emptyDescription: "Orders for this customer will appear here.",
      loadFailed: "Could not load orders",
      showing: "Showing {from}–{to} of {total}",
      showingTotal: "Showing {total}",
      cardTitle: "Order №{id}",
      columns: {
        number: "Order",
        date: "Date",
        items: "Items",
        itemsCount: "{count} items",
        total: "Total",
        status: "Status",
      },
    },
    activity: {
      title: "Action feed",
      allKinds: "All actions",
      kinds: {
        order_created: "Orders",
        order_viewed: "Order opens",
        product_viewed: "Product views",
        checkout: "Payments",
        login: "Logins",
        category_viewed: "Catalogs",
        page_viewed: "Pages",
      },
      titles: {
        order_created: "Order created",
        order_viewed: "Opened order",
        product_viewed: "Product viewed",
        checkout: "Went to payment",
        login: "Signed in",
        category_viewed: "Viewed catalog",
        page_viewed: "Opened page",
      },
      groups: {
        today: "Today",
        yesterday: "Yesterday",
      },
      empty: "No activity yet",
      emptyDescription: "Customer actions will show up here.",
      loadFailed: "Could not load activity",
      showing: "Showing {from}–{to} of {total}",
      showingTotal: "Showing {total}",
    },
    sessions: {
      title: "Sign-in history",
      empty: "No sessions yet",
      emptyDescription: "Browser sign-ins for this customer will appear here.",
      loadFailed: "Could not load sessions",
      showing: "Showing {from}–{to} of {total}",
      showingTotal: "Showing {total}",
      activeBadge: "Active",
      durationMinutes: "{minutes} min",
      durationHours: "{hours} h {minutes} min",
      cardTitle: "Session №{id}",
      columns: {
        device: "Device",
        ip: "IP address",
        location: "Location",
        started: "Login",
        ended: "Logout",
        duration: "Duration",
      },
    },
    info: {
      title: "Additional info",
      phone: "Phone",
      phoneEmpty: "—",
      device: "Device",
      lastLogin: "Last login",
      joined: "Joined",
      location: "Location",
      locationEmpty: "—",
    },
    statuses: {
      active: "Active",
      frozen: "Frozen",
      blocked: "Blocked",
    },
    orderStatuses: {
      new: "New",
      confirmed: "Confirmed",
      assembling: "Assembling",
      delivering: "Delivering",
      completed: "Completed",
      cancelled: "Cancelled",
    },
    currencySuffix: " UZS",
    loadFailed: "Could not load customer",
    notFound: "Customer not found",
    actions: {
      freeze: "Freeze account",
      unfreeze: "Unfreeze account",
      block: "Block customer",
      unblock: "Unblock customer",
      cancel: "Cancel",
      modalConfirm: "Confirm",
      success: "Customer updated",
      failed: "Could not update customer",
    },
    confirm: {
      freeze: {
        title: "Freeze customer?",
        description: "They will not be able to place new orders.",
        success: "Customer frozen",
      },
      unfreeze: {
        title: "Unfreeze customer?",
        description: "Restore access to place orders.",
        success: "Customer unfrozen",
      },
      block: {
        title: "Block customer?",
        description: "Fully block access to the store.",
        success: "Customer blocked",
      },
      unblock: {
        title: "Unblock customer?",
        description: "Restore full access to the store.",
        success: "Customer unblocked",
      },
    },
  },
  ru: {
    title: "Клиент",
    titleWithId: "Клиент №{id}",
    profile: {
      title: "Информация",
      name: "Клиент",
      username: "Юзернейм",
      status: "Статус",
    },
    stats: {
      orders: "Всего заказов",
      spent: "Общая сумма покупок",
      avgCheck: "Средний чек",
      frequency: "Интервал между заказами",
      frequencyUnit: "{days} дн.",
      empty: "—",
    },
    tabs: {
      orders: "Заказы",
      activity: "Активность",
      sessions: "Сессии",
    },
    orders: {
      title: "История заказов",
      statusAll: "Все",
      empty: "Заказов пока нет",
      emptyDescription: "Заказы этого клиента появятся здесь.",
      loadFailed: "Не удалось загрузить заказы",
      showing: "Показано {from}–{to} из {total}",
      showingTotal: "Показано {total}",
      cardTitle: "Заказ №{id}",
      columns: {
        number: "Заказ",
        date: "Дата",
        items: "Товары",
        itemsCount: "{count} товара",
        total: "Сумма",
        status: "Статус",
      },
    },
    activity: {
      title: "Лента действий",
      allKinds: "Все действия",
      kinds: {
        order_created: "Заказы",
        order_viewed: "Открытия заказов",
        product_viewed: "Просмотры товаров",
        checkout: "Оплата",
        login: "Входы",
        category_viewed: "Каталоги",
        page_viewed: "Страницы",
      },
      titles: {
        order_created: "Создал заказ",
        order_viewed: "Открыл заказ",
        product_viewed: "Посмотрел товар",
        checkout: "Перешёл к оплате",
        login: "Вошёл в аккаунт",
        category_viewed: "Посмотрел каталог",
        page_viewed: "Открыл страницу",
      },
      groups: {
        today: "Сегодня",
        yesterday: "Вчера",
      },
      empty: "Активности пока нет",
      emptyDescription: "Действия клиента появятся здесь.",
      loadFailed: "Не удалось загрузить активность",
      showing: "Показано {from}–{to} из {total}",
      showingTotal: "Показано {total}",
    },
    sessions: {
      title: "История входов",
      empty: "Сессий пока нет",
      emptyDescription: "Входы клиента в браузере появятся здесь.",
      loadFailed: "Не удалось загрузить сессии",
      showing: "Показано {from}–{to} из {total}",
      showingTotal: "Показано {total}",
      activeBadge: "Активна",
      durationMinutes: "{minutes} мин",
      durationHours: "{hours} ч {minutes} мин",
      cardTitle: "Сессия №{id}",
      columns: {
        device: "Устройство",
        ip: "IP-адрес",
        location: "Местоположение",
        started: "Вход",
        ended: "Выход",
        duration: "Длительность",
      },
    },
    info: {
      title: "Доп. информация",
      phone: "Телефон",
      phoneEmpty: "—",
      device: "Устройство",
      lastLogin: "Последний вход",
      joined: "Дата присоединения",
      location: "Местоположение",
      locationEmpty: "—",
    },
    statuses: {
      active: "Активен",
      frozen: "Заморожен",
      blocked: "Заблокирован",
    },
    orderStatuses: {
      new: "Новый",
      confirmed: "Подтверждён",
      assembling: "В сборке",
      delivering: "Доставляется",
      completed: "Завершён",
      cancelled: "Отменён",
    },
    currencySuffix: " сум",
    loadFailed: "Не удалось загрузить клиента",
    notFound: "Клиент не найден",
    actions: {
      freeze: "Заморозить",
      unfreeze: "Разморозить",
      block: "Заблокировать",
      unblock: "Разблокировать",
      cancel: "Отмена",
      modalConfirm: "Подтвердить",
      success: "Клиент обновлён",
      failed: "Не удалось обновить клиента",
    },
    confirm: {
      freeze: {
        title: "Заморозить клиента?",
        description: "Он не сможет оформлять новые заказы.",
        success: "Клиент заморожен",
      },
      unfreeze: {
        title: "Разморозить клиента?",
        description: "Вернуть возможность оформлять заказы.",
        success: "Клиент разморожен",
      },
      block: {
        title: "Заблокировать клиента?",
        description: "Полностью закрыть доступ к магазину.",
        success: "Клиент заблокирован",
      },
      unblock: {
        title: "Разблокировать клиента?",
        description: "Вернуть полный доступ к магазину.",
        success: "Клиент разблокирован",
      },
    },
  },
  uz: {
    title: "Mijoz",
    titleWithId: "Mijoz №{id}",
    profile: {
      title: "Ma'lumot",
      name: "Mijoz",
      username: "Username",
      status: "Holat",
    },
    stats: {
      orders: "Jami buyurtmalar",
      spent: "Jami xaridlar",
      avgCheck: "O‘rtacha chek",
      frequency: "Buyurtmalar oralig‘i",
      frequencyUnit: "{days} kun",
      empty: "—",
    },
    tabs: {
      orders: "Buyurtmalar",
      activity: "Faollik",
      sessions: "Sessiyalar",
    },
    orders: {
      title: "Buyurtmalar tarixi",
      statusAll: "Barchasi",
      empty: "Hali buyurtma yo‘q",
      emptyDescription: "Ushbu mijoz buyurtmalari shu yerda ko‘rinadi.",
      loadFailed: "Buyurtmalarni yuklab bo‘lmadi",
      showing: "{total} dan {from}–{to} ko‘rsatilmoqda",
      showingTotal: "{total} ta ko‘rsatilmoqda",
      cardTitle: "Buyurtma №{id}",
      columns: {
        number: "Buyurtma",
        date: "Sana",
        items: "Mahsulotlar",
        itemsCount: "{count} ta",
        total: "Summa",
        status: "Holat",
      },
    },
    activity: {
      title: "Amallar lentasi",
      allKinds: "Barcha amallar",
      kinds: {
        order_created: "Buyurtmalar",
        order_viewed: "Buyurtma ochish",
        product_viewed: "Mahsulot ko‘rish",
        checkout: "To‘lov",
        login: "Kirishlar",
        category_viewed: "Kataloglar",
        page_viewed: "Sahifalar",
      },
      titles: {
        order_created: "Buyurtma yaratdi",
        order_viewed: "Buyurtmani ochdi",
        product_viewed: "Mahsulotni ko‘rdi",
        checkout: "To‘lovga o‘tdi",
        login: "Hisobga kirdi",
        category_viewed: "Katalogni ko‘rdi",
        page_viewed: "Sahifani ochdi",
      },
      groups: {
        today: "Bugun",
        yesterday: "Kecha",
      },
      empty: "Hali faollik yo‘q",
      emptyDescription: "Mijoz amallari shu yerda ko‘rinadi.",
      loadFailed: "Faollikni yuklab bo‘lmadi",
      showing: "{total} dan {from}–{to} ko‘rsatilmoqda",
      showingTotal: "{total} ta ko‘rsatilmoqda",
    },
    sessions: {
      title: "Kirish tarixi",
      empty: "Sessiyalar yo‘q",
      emptyDescription: "Mijoz brauzer kirishlari shu yerda ko‘rinadi.",
      loadFailed: "Sessiyalarni yuklab bo‘lmadi",
      showing: "{total} dan {from}–{to} ko‘rsatilmoqda",
      showingTotal: "{total} ta ko‘rsatilmoqda",
      activeBadge: "Faol",
      durationMinutes: "{minutes} daq",
      durationHours: "{hours} soat {minutes} daq",
      cardTitle: "Sessiya №{id}",
      columns: {
        device: "Qurilma",
        ip: "IP-manzil",
        location: "Joylashuv",
        started: "Kirish",
        ended: "Chiqish",
        duration: "Davomiyligi",
      },
    },
    info: {
      title: "Qo‘shimcha ma’lumot",
      phone: "Telefon",
      phoneEmpty: "—",
      device: "Qurilma",
      lastLogin: "Oxirgi kirish",
      joined: "Qo‘shilgan sana",
      location: "Joylashuv",
      locationEmpty: "—",
    },
    statuses: {
      active: "Faol",
      frozen: "Muzlatilgan",
      blocked: "Bloklangan",
    },
    orderStatuses: {
      new: "Yangi",
      confirmed: "Tasdiqlangan",
      assembling: "Yig‘ilmoqda",
      delivering: "Yetkazilmoqda",
      completed: "Yakunlangan",
      cancelled: "Bekor qilindi",
    },
    currencySuffix: " so‘m",
    loadFailed: "Mijozni yuklab bo‘lmadi",
    notFound: "Mijoz topilmadi",
    actions: {
      freeze: "Hisobni muzlatish",
      unfreeze: "Muzlatishni olish",
      block: "Mijozni bloklash",
      unblock: "Blokdan chiqarish",
      cancel: "Bekor qilish",
      modalConfirm: "Tasdiqlash",
      success: "Mijoz yangilandi",
      failed: "Mijozni yangilab bo‘lmadi",
    },
    confirm: {
      freeze: {
        title: "Mijozni muzlatasizmi?",
        description: "U yangi buyurtma bera olmaydi.",
        success: "Mijoz muzlatildi",
      },
      unfreeze: {
        title: "Muzlatishni olasizmi?",
        description: "Buyurtma berish imkoniyatini qaytarish.",
        success: "Mijoz muzlatishdan chiqarildi",
      },
      block: {
        title: "Mijozni bloklaysizmi?",
        description: "Do‘konga kirishni to‘liq yopish.",
        success: "Mijoz bloklandi",
      },
      unblock: {
        title: "Blokdan chiqarasizmi?",
        description: "Do‘konga to‘liq kirishni qaytarish.",
        success: "Mijoz blokdan chiqarildi",
      },
    },
  },
};

export function getCustomerEditCopy(locale: Locale): CustomerEditCopy {
  return customerEditCopy[locale];
}