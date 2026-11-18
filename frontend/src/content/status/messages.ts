import type { Locale } from "@/types/landing";

export type StatusKind =
  | "maintenance"
  | "blocked"
  | "frozen"
  | "session_expired"
  | "offline"
  | "fatal"
  | "not_found";

export type StatusCopy = {
  maintenance: { title: string; text: string; retry: string };
  blocked: { title: string; text: string };
  frozen: { title: string; text: string };
  session_expired: { title: string; text: string; cta: string; reload: string };
  offline: { title: string; text: string; retry: string };
  fatal: { title: string; text: string; retry: string };
  not_found: { title: string; text: string; home: string };
  home: string;
  login: string;
};

export const STATUS_KINDS: readonly StatusKind[] = [
  "maintenance",
  "blocked",
  "frozen",
  "session_expired",
  "offline",
  "fatal",
  "not_found",
] as const;

export function isStatusKind(value: string): value is StatusKind {
  return (STATUS_KINDS as readonly string[]).includes(value);
}

export const statusCopy: Record<Locale, StatusCopy> = {
  en: {
    maintenance: {
      title: "Under maintenance",
      text: "StoreBox is temporarily unavailable. Please try again in a few minutes.",
      retry: "Try again",
    },
    blocked: {
      title: "Account blocked",
      text: "Access to this account has been blocked. Contact support if you think this is a mistake.",
    },
    frozen: {
      title: "Account frozen",
      text: "Your shop or account is frozen. Sign in later or contact support to restore access.",
    },
    session_expired: {
      title: "Session expired",
      text: "Your session has expired. Sign in again to continue.",
      cta: "Sign in",
      reload: "Reload",
    },
    offline: {
      title: "No internet connection",
      text: "Check your connection and try again.",
      retry: "Retry",
    },
    fatal: {
      title: "Something went wrong",
      text: "Please try again in a moment.",
      retry: "Retry",
    },
    not_found: {
      title: "Page not found",
      text: "This page does not exist or was moved.",
      home: "Back to home",
    },
    home: "Back to home",
    login: "Sign in",
  },
  ru: {
    maintenance: {
      title: "Технические работы",
      text: "StoreBox временно недоступен. Попробуйте снова через несколько минут.",
      retry: "Повторить",
    },
    blocked: {
      title: "Аккаунт заблокирован",
      text: "Доступ к этому аккаунту заблокирован. Свяжитесь с поддержкой, если это ошибка.",
    },
    frozen: {
      title: "Аккаунт заморожен",
      text: "Магазин или аккаунт заморожены. Войдите позже или обратитесь в поддержку.",
    },
    session_expired: {
      title: "Сессия истекла",
      text: "Срок действия сессии истёк. Войдите снова, чтобы продолжить.",
      cta: "Войти",
      reload: "Обновить",
    },
    offline: {
      title: "Нет подключения к интернету",
      text: "Проверьте соединение и попробуйте снова.",
      retry: "Повторить",
    },
    fatal: {
      title: "Что-то пошло не так",
      text: "Попробуйте ещё раз через мгновение.",
      retry: "Повторить",
    },
    not_found: {
      title: "Страница не найдена",
      text: "Такой страницы нет или она была перемещена.",
      home: "На главную",
    },
    home: "На главную",
    login: "Войти",
  },
  uz: {
    maintenance: {
      title: "Texnik ishlar",
      text: "StoreBox vaqtincha mavjud emas. Bir necha daqiqadan so'ng qayta urinib ko'ring.",
      retry: "Qayta urinish",
    },
    blocked: {
      title: "Hisob bloklangan",
      text: "Bu hisobga kirish bloklangan. Xato deb hisoblasangiz, qo'llab-quvvatlashga murojaat qiling.",
    },
    frozen: {
      title: "Hisob muzlatilgan",
      text: "Do'kon yoki hisob muzlatilgan. Keyinroq kiring yoki qo'llab-quvvatlashga murojaat qiling.",
    },
    session_expired: {
      title: "Sessiya muddati tugadi",
      text: "Sessiya muddati tugagan. Davom etish uchun qayta kiring.",
      cta: "Kirish",
      reload: "Yangilash",
    },
    offline: {
      title: "Internet aloqasi yoʻq",
      text: "Aloqani tekshirib, qayta urinib koʻring.",
      retry: "Qayta urinish",
    },
    fatal: {
      title: "Xatolik yuz berdi",
      text: "Birozdan soʻng qayta urinib koʻring.",
      retry: "Qayta urinish",
    },
    not_found: {
      title: "Sahifa topilmadi",
      text: "Bunday sahifa yoʻq yoki koʻchirilgan.",
      home: "Bosh sahifa",
    },
    home: "Bosh sahifa",
    login: "Kirish",
  },
};

export function getStatusCopy(locale: Locale): StatusCopy {
  return statusCopy[locale];
}
