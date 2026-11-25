import type { OrderStatusKey } from "@/content/dashboard/messages";
import type { Locale } from "@/types/landing";

export type OrderTimelineStepKey =
  | "new"
  | "confirmed"
  | "assembling"
  | "delivering"
  | "completed";

export type OrderDetailCopy = {
  title: string;
  titleWithNumber: string;
  statusBox: {
    title: string;
    current: string;
    /** Shown under the active timeline step instead of a date. */
    awaiting: string;
  };
  timeline: Record<OrderTimelineStepKey, string>;
  items: {
    title: string;
    titleCount: string;
    empty: string;
    emptyDescription: string;
    /** Mobile card header, e.g. "Товар №{id}". */
    cardTitle: string;
    product: string;
    sku: string;
    qty: string;
    unitPrice: string;
    lineTotal: string;
    total: string;
  };
  customer: {
    title: string;
    name: string;
    username: string;
    phone: string;
    phoneEmpty: string;
  };
  delivery: {
    title: string;
    method: string;
    address: string;
    detailApartment: string;
    detailEntrance: string;
    detailFloor: string;
    detailIntercom: string;
    detailCourierComment: string;
    /** Detail row label (value is open-map pill button). */
    map: string;
    cost: string;
    costFree: string;
    costUnknown: string;
    date: string;
    empty: string;
    edit: string;
    methods: Record<string, string>;
    editor: {
      title: string;
      tashkentOnly: string;
      modeFree: string;
      modeFixed: string;
      modeUnknown: string;
      price: string;
      currency: string;
      priceRequired: string;
      fillData: string;
      save: string;
      continue: string;
      cancel: string;
      saved: string;
      saveFailed: string;
    };
  };
  payment: {
    title: string;
    status: string;
    method: string;
    sum: string;
    txn: string;
    date: string;
    empty: string;
    openTxn: string;
    downloadTxn: string;
    receiptLoadFailed: string;
    statuses: Record<string, string>;
    methods: Record<string, string>;
  };
  statuses: Record<OrderStatusKey, string>;
  currencySuffix: string;
  loadFailed: string;
  notFound: string;
  actions: {
    confirm: string;
    assemble: string;
    toCourier: string;
    complete: string;
    cancelOrder: string;
    cancel: string;
    modalConfirm: string;
    success: string;
    failed: string;
  };
  confirm: {
    confirm: { title: string; description: string; success: string };
    assemble: { title: string; description: string; success: string };
    toCourier: { title: string; description: string; success: string };
    complete: {
      title: string;
      description: string;
      deliveryLine: string;
      success: string;
    };
    cancel: { title: string; description: string; success: string };
  };
};

const statusesEn: Record<OrderStatusKey, string> = {
  new: "New",
  confirmed: "Confirmed",
  assembling: "Assembling",
  delivering: "Delivering",
  completed: "Completed",
  cancelled: "Cancelled",
};

const statusesRu: Record<OrderStatusKey, string> = {
  new: "Новый",
  confirmed: "Подтверждён",
  assembling: "В сборке",
  delivering: "Доставляется",
  completed: "Завершён",
  cancelled: "Отменён",
};

const deliveryMethodsEn: Record<string, string> = {
  courier: "Courier",
  delivery: "Courier",
  standard: "Courier",
  pickup: "Store pickup",
  self_pickup: "Store pickup",
  "self-pickup": "Store pickup",
};

const deliveryMethodsRu: Record<string, string> = {
  courier: "Курьер",
  delivery: "Курьер",
  standard: "Курьер",
  pickup: "Самовывоз",
  self_pickup: "Самовывоз",
  "self-pickup": "Самовывоз",
};

const paymentStatusesEn: Record<string, string> = {
  pending: "Pending",
  succeeded: "Paid",
  failed: "Failed",
  cancelled: "Cancelled",
};

const paymentStatusesRu: Record<string, string> = {
  pending: "Ожидает",
  succeeded: "Оплачен",
  failed: "Ошибка",
  cancelled: "Отменён",
};

const paymentStatusesUz: Record<string, string> = {
  pending: "Kutilmoqda",
  succeeded: "Toʻlangan",
  failed: "Xatolik",
  cancelled: "Bekor qilindi",
};

const deliveryMethodsUz: Record<string, string> = {
  courier: "Kuryer",
  delivery: "Kuryer",
  standard: "Kuryer",
  pickup: "Oʻzim olib ketaman",
  self_pickup: "Oʻzim olib ketaman",
  "self-pickup": "Oʻzim olib ketaman",
};

const statusesUz: Record<OrderStatusKey, string> = {
  new: "Yangi",
  confirmed: "Tasdiqlangan",
  assembling: "Yig‘ilmoqda",
  delivering: "Yetkazilmoqda",
  completed: "Yakunlangan",
  cancelled: "Bekor qilindi",
};

export const orderDetailCopy: Record<Locale, OrderDetailCopy> = {
  en: {
    title: "Order",
    titleWithNumber: "Order №{number}",
    statusBox: {
      title: "Order status",
      current: "Current status",
      awaiting: "Awaiting action",
    },
    timeline: {
      new: "New",
      confirmed: "Confirmed",
      assembling: "Assembling",
      delivering: "Delivering",
      completed: "Completed",
    },
    items: {
      title: "Items in order",
      titleCount: "Items in order ({count})",
      empty: "No items in this order",
      emptyDescription: "Products from this order will appear here.",
      cardTitle: "Product №{id}",
      product: "Product",
      sku: "SKU",
      qty: "Quantity",
      unitPrice: "Price",
      lineTotal: "Amount",
      total: "Total",
    },
    customer: {
      title: "Customer",
      name: "Name",
      username: "Username",
      phone: "Phone",
      phoneEmpty: "—",
    },
    delivery: {
      title: "Delivery",
      method: "Method",
      address: "Address",
      detailApartment: "Apt / office",
      detailEntrance: "Entrance",
      detailFloor: "Floor",
      detailIntercom: "Door code",
      detailCourierComment: "Courier note",
      map: "Map",
      cost: "Cost",
      costFree: "Free",
      costUnknown: "To be confirmed",
      date: "Date",
      empty: "—",
      edit: "Edit",
      methods: deliveryMethodsEn,
      editor: {
        title: "Delivery",
        tashkentOnly: "Courier delivery is available strictly within Tashkent.",
        modeFree: "Free",
        modeFixed: "Fixed price",
        modeUnknown: "Unknown",
        price: "Price",
        currency: "UZS",
        priceRequired: "Enter a delivery price",
        fillData: "Fill in the required fields",
        save: "Save",
        continue: "Continue",
        cancel: "Cancel",
        saved: "Delivery updated",
        saveFailed: "Could not update delivery",
      },
    },
    payment: {
      title: "Payment",
      status: "Status",
      method: "Method",
      sum: "Amount",
      txn: "Transaction",
      date: "Date",
      empty: "—",
      openTxn: "Open",
      downloadTxn: "Download",
      receiptLoadFailed: "Could not load receipt",
      statuses: paymentStatusesEn,
      methods: { ...deliveryMethodsEn, card: "Card" },
    },
    statuses: statusesEn,
    currencySuffix: " UZS",
    loadFailed: "Could not load order",
    notFound: "Order not found",
    actions: {
      confirm: "Confirm order",
      assemble: "Start packing",
      toCourier: "Hand to courier",
      complete: "Complete order",
      cancelOrder: "Cancel order",
      cancel: "Cancel",
      modalConfirm: "Confirm",
      success: "Order status updated",
      failed: "Could not update status",
    },
    confirm: {
      confirm: {
        title: "Confirm order?",
        description: "Confirm and move the order to packing.",
        success: "Order confirmed — packing started",
      },
      assemble: {
        title: "Start packing?",
        description: "Move the order to packing.",
        success: "Packing started",
      },
      toCourier: {
        title: "Hand to courier?",
        description: "Mark the order as delivering.",
        success: "Order handed to courier",
      },
      complete: {
        title: "Complete order?",
        description: "Mark this order as completed.",
        deliveryLine: "Delivery: {cost}",
        success: "Order completed",
      },
      cancel: {
        title: "Cancel order?",
        description: "The order will be cancelled.",
        success: "Order cancelled",
      },
    },
  },
  ru: {
    title: "Заказ",
    titleWithNumber: "Заказ №{number}",
    statusBox: {
      title: "Статус заказа",
      current: "Текущий статус",
      awaiting: "Ожидает действия",
    },
    timeline: {
      new: "Новый",
      confirmed: "Подтверждён",
      assembling: "В сборке",
      delivering: "Доставляется",
      completed: "Завершён",
    },
    items: {
      title: "Товары в заказе",
      titleCount: "Товары в заказе ({count})",
      empty: "В заказе нет товаров",
      emptyDescription: "Товары этого заказа появятся здесь.",
      cardTitle: "Товар №{id}",
      product: "Товар",
      sku: "Артикул",
      qty: "Количество",
      unitPrice: "Цена",
      lineTotal: "Сумма",
      total: "Итого",
    },
    customer: {
      title: "Клиент",
      name: "Имя",
      username: "Юзернейм",
      phone: "Телефон",
      phoneEmpty: "—",
    },
    delivery: {
      title: "Доставка",
      method: "Способ",
      address: "Адрес",
      detailApartment: "Квартира / офис",
      detailEntrance: "Подъезд",
      detailFloor: "Этаж",
      detailIntercom: "Домофон",
      detailCourierComment: "Комментарий для курьера",
      map: "Карта",
      cost: "Стоимость",
      costFree: "Бесплатно",
      costUnknown: "Уточняется",
      date: "Дата",
      empty: "—",
      edit: "Редактировать",
      methods: deliveryMethodsRu,
      editor: {
        title: "Доставка",
        tashkentOnly: "Курьерская доставка только строго по Ташкенту.",
        modeFree: "Бесплатная",
        modeFixed: "Фиксированная",
        modeUnknown: "Неизвестна",
        price: "Цена",
        currency: "Сум",
        priceRequired: "Укажите стоимость доставки",
        fillData: "Заполните обязательные поля",
        save: "Сохранить",
        continue: "Продолжить",
        cancel: "Отмена",
        saved: "Доставка обновлена",
        saveFailed: "Не удалось обновить доставку",
      },
    },
    payment: {
      title: "Оплата",
      status: "Статус",
      method: "Способ",
      sum: "Сумма",
      txn: "Транзакция",
      date: "Дата",
      empty: "—",
      openTxn: "Открыть",
      downloadTxn: "Скачать",
      receiptLoadFailed: "Не удалось загрузить чек",
      statuses: paymentStatusesRu,
      methods: { ...deliveryMethodsRu, card: "Карта" },
    },
    statuses: statusesRu,
    currencySuffix: " сум",
    loadFailed: "Не удалось загрузить заказ",
    notFound: "Заказ не найден",
    actions: {
      confirm: "Подтвердить заказ",
      assemble: "Начать сборку",
      toCourier: "Передать курьеру",
      complete: "Завершить заказ",
      cancelOrder: "Отменить заказ",
      cancel: "Отмена",
      modalConfirm: "Подтвердить",
      success: "Статус заказа обновлён",
      failed: "Не удалось обновить статус",
    },
    confirm: {
      confirm: {
        title: "Подтвердить заказ?",
        description: "Подтвердить заказ и сразу перевести в сборку.",
        success: "Заказ подтверждён, начата сборка",
      },
      assemble: {
        title: "Начать сборку?",
        description: "Перевести заказ в сборку.",
        success: "Сборка начата",
      },
      toCourier: {
        title: "Передать курьеру?",
        description: "Отметить заказ как доставляется.",
        success: "Заказ передан курьеру",
      },
      complete: {
        title: "Завершить заказ?",
        description: "Отметить заказ как завершённый.",
        deliveryLine: "Доставка: {cost}",
        success: "Заказ завершён",
      },
      cancel: {
        title: "Отменить заказ?",
        description: "Заказ будет отменён.",
        success: "Заказ отменён",
      },
    },
  },
  uz: {
    title: "Buyurtma",
    titleWithNumber: "Buyurtma №{number}",
    statusBox: {
      title: "Buyurtma holati",
      current: "Joriy holat",
      awaiting: "Harakat kutilmoqda",
    },
    timeline: {
      new: "Yangi",
      confirmed: "Tasdiqlangan",
      assembling: "Yig‘ilmoqda",
      delivering: "Yetkazilmoqda",
      completed: "Yakunlangan",
    },
    items: {
      title: "Buyurtmadagi mahsulotlar",
      titleCount: "Buyurtmadagi mahsulotlar ({count})",
      empty: "Buyurtmada mahsulot yo‘q",
      emptyDescription: "Bu buyurtmadagi mahsulotlar shu yerda ko‘rinadi.",
      cardTitle: "Mahsulot №{id}",
      product: "Mahsulot",
      sku: "SKU",
      qty: "Soni",
      unitPrice: "Narx",
      lineTotal: "Summa",
      total: "Jami",
    },
    customer: {
      title: "Mijoz",
      name: "Ism",
      username: "Username",
      phone: "Telefon",
      phoneEmpty: "—",
    },
    delivery: {
      title: "Yetkazib berish",
      method: "Usul",
      address: "Manzil",
      detailApartment: "Xonadon / ofis",
      detailEntrance: "Kirish",
      detailFloor: "Qavat",
      detailIntercom: "Domofon",
      detailCourierComment: "Kuryer uchun izoh",
      map: "Xarita",
      cost: "Narx",
      costFree: "Bepul",
      costUnknown: "Aniqlanadi",
      date: "Sana",
      empty: "—",
      edit: "Tahrirlash",
      methods: deliveryMethodsUz,
      editor: {
        title: "Yetkazib berish",
        tashkentOnly: "Kuryer yetkazib berish faqat Toshkent bo‘ylab.",
        modeFree: "Bepul",
        modeFixed: "Belgilangan narx",
        modeUnknown: "Noma’lum",
        price: "Narx",
        currency: "So‘m",
        priceRequired: "Yetkazib berish narxini kiriting",
        fillData: "Majburiy maydonlarni to‘ldiring",
        save: "Saqlash",
        continue: "Davom etish",
        cancel: "Bekor qilish",
        saved: "Yetkazib berish yangilandi",
        saveFailed: "Yetkazib berishni yangilab bo‘lmadi",
      },
    },
    payment: {
      title: "To‘lov",
      status: "Holat",
      method: "Usul",
      sum: "Summa",
      txn: "Tranzaksiya",
      date: "Sana",
      empty: "—",
      openTxn: "Ochish",
      downloadTxn: "Yuklab olish",
      receiptLoadFailed: "Chekni yuklab bo‘lmadi",
      statuses: paymentStatusesUz,
      methods: { ...deliveryMethodsUz, card: "Karta" },
    },
    statuses: statusesUz,
    currencySuffix: " so‘m",
    loadFailed: "Buyurtmani yuklab bo‘lmadi",
    notFound: "Buyurtma topilmadi",
    actions: {
      confirm: "Buyurtmani tasdiqlash",
      assemble: "Yig‘ishni boshlash",
      toCourier: "Kuryerga topshirish",
      complete: "Buyurtmani yakunlash",
      cancelOrder: "Buyurtmani bekor qilish",
      cancel: "Bekor qilish",
      modalConfirm: "Tasdiqlash",
      success: "Buyurtma holati yangilandi",
      failed: "Holatni yangilab bo‘lmadi",
    },
    confirm: {
      confirm: {
        title: "Buyurtmani tasdiqlaysizmi?",
        description: "Tasdiqlang va darhol yig‘ishga o‘tkazing.",
        success: "Buyurtma tasdiqlandi, yig‘ish boshlandi",
      },
      assemble: {
        title: "Yig‘ishni boshlaysizmi?",
        description: "Buyurtmani yig‘ish holatiga o‘tkazish.",
        success: "Yig‘ish boshlandi",
      },
      toCourier: {
        title: "Kuryerga topshirasizmi?",
        description: "Buyurtmani yetkazilmoqda deb belgilash.",
        success: "Buyurtma kuryerga topshirildi",
      },
      complete: {
        title: "Buyurtmani yakunlaysizmi?",
        description: "Buyurtmani yakunlangan deb belgilash.",
        deliveryLine: "Yetkazib berish: {cost}",
        success: "Buyurtma yakunlandi",
      },
      cancel: {
        title: "Buyurtmani bekor qilasizmi?",
        description: "Buyurtma bekor qilinadi.",
        success: "Buyurtma bekor qilindi",
      },
    },
  },
};

export function getOrderDetailCopy(locale: Locale): OrderDetailCopy {
  return orderDetailCopy[locale];
}
