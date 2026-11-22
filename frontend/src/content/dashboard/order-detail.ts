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
    /** Active step = «awaiting confirmation» while status is still `new`. */
    awaitingConfirmation: string;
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
    cost: string;
    date: string;
    empty: string;
    methods: Record<string, string>;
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
    complete: { title: string; description: string; success: string };
    cancel: { title: string; description: string; success: string };
  };
};

const statusesEn: Record<OrderStatusKey, string> = {
  new: "Awaiting confirmation",
  confirmed: "Confirmed",
  assembling: "Assembling",
  delivering: "Delivering",
  completed: "Completed",
  cancelled: "Cancelled",
};

const statusesRu: Record<OrderStatusKey, string> = {
  new: "Ожидание подтверждения",
  confirmed: "Подтверждён",
  assembling: "В сборке",
  delivering: "Доставляется",
  completed: "Завершён",
  cancelled: "Отменён",
};

const deliveryMethodsEn: Record<string, string> = {
  courier: "Courier delivery",
  delivery: "Courier delivery",
  standard: "Courier delivery",
  pickup: "Store pickup",
  self_pickup: "Store pickup",
  "self-pickup": "Store pickup",
};

const deliveryMethodsRu: Record<string, string> = {
  courier: "Курьерская доставка",
  delivery: "Курьерская доставка",
  standard: "Курьерская доставка",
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
  courier: "Kuryer yetkazib berish",
  delivery: "Kuryer yetkazib berish",
  standard: "Kuryer yetkazib berish",
  pickup: "Oʻzim olib ketaman",
  self_pickup: "Oʻzim olib ketaman",
  "self-pickup": "Oʻzim olib ketaman",
};

const statusesUz: Record<OrderStatusKey, string> = {
  new: "Tasdiqlash kutilmoqda",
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
      awaiting: "In progress",
      awaitingConfirmation: "Awaiting confirmation",
    },
    timeline: {
      new: "New",
      confirmed: "Awaiting confirmation",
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
      cost: "Cost",
      date: "Date",
      empty: "—",
      methods: deliveryMethodsEn,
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
      statuses: paymentStatusesEn,
      methods: { ...deliveryMethodsEn, card: "Bank card" },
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
      awaiting: "В работе",
      awaitingConfirmation: "Ожидает подтверждения",
    },
    timeline: {
      new: "Новый",
      confirmed: "Ожидание подтверждения",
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
      cost: "Стоимость",
      date: "Дата",
      empty: "—",
      methods: deliveryMethodsRu,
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
      statuses: paymentStatusesRu,
      methods: { ...deliveryMethodsRu, card: "Банковская карта" },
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
      awaiting: "Jarayonda",
      awaitingConfirmation: "Tasdiqlash kutilmoqda",
    },
    timeline: {
      new: "Yangi",
      confirmed: "Tasdiqlash kutilmoqda",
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
      cost: "Narx",
      date: "Sana",
      empty: "—",
      methods: deliveryMethodsUz,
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
      statuses: paymentStatusesUz,
      methods: { ...deliveryMethodsUz, card: "Bank kartasi" },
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
