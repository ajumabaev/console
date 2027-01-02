import type { Locale } from "@/types/landing";

export type PartnerCopy = {
  commissions: string;
  debtTitle: string;
  rates: { default: string; stars: string; premium: string; gifts: string };
  accrued: string;
  paid: string;
  due: string;
  pay: string;
  modalTitle: string;
  amount: string;
  card: string;
  holder: string;
  warning: string;
  waiting: string;
  close: string;
  copy: string;
  holdReason: string;
  staffOnly: string;
  youCanUnfreeze: string;
  /** Keyed by StarPay freeze_code. `other` covers the rest. */
  freeze: Record<string, string>;
  /** Keyed by API error code. */
  errors: Record<string, string>;
};

const en: PartnerCopy = {
  commissions: "Commissions",
  debtTitle: "Debt",
  rates: { default: "Default", stars: "Stars", premium: "Premium", gifts: "Gifts" },
  accrued: "Accrued",
  paid: "Paid",
  due: "To pay",
  pay: "Pay",
  modalTitle: "Pay commission to StarPay",
  amount: "Exact amount",
  card: "StarPay card",
  holder: "Card holder",
  warning: "Send exactly this amount. A different amount will not be confirmed automatically.",
  waiting: "The payment is confirmed automatically after the transfer arrives.",
  close: "Close",
  copy: "Copy",
  holdReason: "Freeze reason",
  staffOnly: "Only StarPay can release this hold.",
  youCanUnfreeze: "Fix the cause, then unfreeze the order.",
  freeze: {
    PARTNER_FREEZE: "Frozen by you",
    TREASURY_NOT_FUNDED: "Your TON wallet has insufficient balance",
    INSUFFICIENT_TREASURY: "Your TON wallet has insufficient balance",
    TREASURY_BALANCE_UNKNOWN: "Your wallet balance could not be read",
    PARTNER_WALLET_UNAVAILABLE: "No usable TON wallet is connected",
    RISK_HOLD: "Security review",
    NEW_ACCOUNT_HOLD: "Security review",
    AMOUNT_HOLD: "Security review",
    USER_BLOCKED: "The buyer is blocked",
    ACCOUNT_FROZEN: "The buyer account is frozen",
    ADMIN_FREEZE: "Held by StarPay",
    other: "Held by StarPay for review",
  },
  errors: {
    CARD_TAKEN: "This card is already in use",
    WALLET_TAKEN: "This wallet is already in use",
    WALLET_MISMATCH: "The address does not belong to this mnemonic",
    WALLET_INVALID: "Check the wallet details",
    NOTIFY_TAKEN: "This username is already in use",
    NOTIFY_UNREACHABLE: "Open the bot and press Start",
    ACCOUNT_TAKEN: "This Telegram account is already in use",
    ORDER_CRITICAL_HOLD: "Only StarPay can release this hold",
    ORDER_FROZEN: "Unfreeze the order first",
    TREASURY_NOT_FUNDED: "Your TON wallet has insufficient balance",
    FRAGMENT_AUTH_REQUIRED: "Processing is temporarily unavailable",
    NO_DEBT: "There is nothing to pay",
    PAYMENT_CARD_UNAVAILABLE: "Payment is temporarily unavailable",
    PAYMENT_CAPACITY: "Too many open payments. Try again shortly",
    CREDENTIALS_MANAGED: "Your login and password are managed by StarPay",
    PARTNER_FROZEN: "Your account is frozen: read-only access",
  },
};

const ru: PartnerCopy = {
  commissions: "Комиссии",
  debtTitle: "Долг",
  rates: { default: "Общая", stars: "Звезды", premium: "Premium", gifts: "Подарки" },
  accrued: "Начислено",
  paid: "Оплачено",
  due: "К оплате",
  pay: "Оплатить",
  modalTitle: "Оплата комиссии StarPay",
  amount: "Точная сумма",
  card: "Карта StarPay",
  holder: "Владелец карты",
  warning: "Отправьте ровно эту сумму. Другая сумма не подтвердится автоматически.",
  waiting: "Платёж подтвердится автоматически после поступления перевода.",
  close: "Закрыть",
  copy: "Копировать",
  holdReason: "Причина заморозки",
  staffOnly: "Снять эту блокировку может только StarPay.",
  youCanUnfreeze: "Устраните причину и разморозьте заказ.",
  freeze: {
    PARTNER_FREEZE: "Заморожен вами",
    TREASURY_NOT_FUNDED: "Недостаточно средств на вашем TON-кошельке",
    INSUFFICIENT_TREASURY: "Недостаточно средств на вашем TON-кошельке",
    TREASURY_BALANCE_UNKNOWN: "Не удалось получить баланс вашего кошелька",
    PARTNER_WALLET_UNAVAILABLE: "Не подключён рабочий TON-кошелёк",
    RISK_HOLD: "Проверка безопасности",
    NEW_ACCOUNT_HOLD: "Проверка безопасности",
    AMOUNT_HOLD: "Проверка безопасности",
    USER_BLOCKED: "Покупатель заблокирован",
    ACCOUNT_FROZEN: "Аккаунт покупателя заморожен",
    ADMIN_FREEZE: "Удержан StarPay",
    other: "Удержан StarPay на проверке",
  },
  errors: {
    CARD_TAKEN: "Эта карта уже используется",
    WALLET_TAKEN: "Этот кошелёк уже используется",
    WALLET_MISMATCH: "Адрес не принадлежит этой мнемонике",
    WALLET_INVALID: "Проверьте данные кошелька",
    NOTIFY_TAKEN: "Этот юзернейм уже используется",
    NOTIFY_UNREACHABLE: "Откройте бота и нажмите Start",
    ACCOUNT_TAKEN: "Этот Telegram-аккаунт уже используется",
    ORDER_CRITICAL_HOLD: "Снять эту блокировку может только StarPay",
    ORDER_FROZEN: "Сначала разморозьте заказ",
    TREASURY_NOT_FUNDED: "Недостаточно средств на вашем TON-кошельке",
    FRAGMENT_AUTH_REQUIRED: "Обработка временно недоступна",
    NO_DEBT: "Долга нет",
    PAYMENT_CARD_UNAVAILABLE: "Оплата временно недоступна",
    PAYMENT_CAPACITY: "Слишком много открытых платежей. Повторите позже",
    CREDENTIALS_MANAGED: "Логин и пароль меняет StarPay",
    PARTNER_FROZEN: "Аккаунт заморожен: только просмотр",
  },
};

const uz: PartnerCopy = {
  commissions: "Komissiyalar",
  debtTitle: "Qarz",
  rates: { default: "Umumiy", stars: "Yulduzlar", premium: "Premium", gifts: "Sovg‘alar" },
  accrued: "Hisoblangan",
  paid: "To‘langan",
  due: "To‘lanishi kerak",
  pay: "To‘lash",
  modalTitle: "StarPay komissiyasini to‘lash",
  amount: "Aniq summa",
  card: "StarPay kartasi",
  holder: "Karta egasi",
  warning: "Aynan shu summani yuboring. Boshqa summa avtomatik tasdiqlanmaydi.",
  waiting: "O‘tkazma kelib tushgach, to‘lov avtomatik tasdiqlanadi.",
  close: "Yopish",
  copy: "Nusxalash",
  holdReason: "Muzlatish sababi",
  staffOnly: "Bu blokni faqat StarPay yecha oladi.",
  youCanUnfreeze: "Sababni bartaraf etib, buyurtma muzlatishini yeching.",
  freeze: {
    PARTNER_FREEZE: "Siz muzlatgansiz",
    TREASURY_NOT_FUNDED: "TON hamyoningizda mablag‘ yetarli emas",
    INSUFFICIENT_TREASURY: "TON hamyoningizda mablag‘ yetarli emas",
    TREASURY_BALANCE_UNKNOWN: "Hamyoningiz balansini o‘qib bo‘lmadi",
    PARTNER_WALLET_UNAVAILABLE: "Ishlaydigan TON hamyon ulanmagan",
    RISK_HOLD: "Xavfsizlik tekshiruvi",
    NEW_ACCOUNT_HOLD: "Xavfsizlik tekshiruvi",
    AMOUNT_HOLD: "Xavfsizlik tekshiruvi",
    USER_BLOCKED: "Xaridor bloklangan",
    ACCOUNT_FROZEN: "Xaridor hisobi muzlatilgan",
    ADMIN_FREEZE: "StarPay tomonidan ushlab turilgan",
    other: "StarPay tekshiruvi uchun ushlab turilgan",
  },
  errors: {
    CARD_TAKEN: "Bu karta allaqachon ishlatilmoqda",
    WALLET_TAKEN: "Bu hamyon allaqachon ishlatilmoqda",
    WALLET_MISMATCH: "Manzil bu mnemonikaga tegishli emas",
    WALLET_INVALID: "Hamyon ma’lumotlarini tekshiring",
    NOTIFY_TAKEN: "Bu username allaqachon ishlatilmoqda",
    NOTIFY_UNREACHABLE: "Botni ochib, Start tugmasini bosing",
    ACCOUNT_TAKEN: "Bu Telegram akkaunt allaqachon ishlatilmoqda",
    ORDER_CRITICAL_HOLD: "Bu blokni faqat StarPay yecha oladi",
    ORDER_FROZEN: "Avval buyurtma muzlatishini yeching",
    TREASURY_NOT_FUNDED: "TON hamyoningizda mablag‘ yetarli emas",
    FRAGMENT_AUTH_REQUIRED: "Qayta ishlash vaqtincha mavjud emas",
    NO_DEBT: "Qarz yo‘q",
    PAYMENT_CARD_UNAVAILABLE: "To‘lov vaqtincha mavjud emas",
    PAYMENT_CAPACITY: "Ochiq to‘lovlar juda ko‘p. Keyinroq urinib ko‘ring",
    CREDENTIALS_MANAGED: "Login va parolni StarPay o‘zgartiradi",
    PARTNER_FROZEN: "Hisob muzlatilgan: faqat ko‘rish",
  },
};

const all: Record<Locale, PartnerCopy> = { en, ru, uz };

export function getPartnerCopy(locale: Locale): PartnerCopy {
  return all[locale];
}

export function freezeLabel(copy: PartnerCopy, code: string | undefined): string {
  return copy.freeze[code ?? ""] ?? copy.freeze.other;
}
