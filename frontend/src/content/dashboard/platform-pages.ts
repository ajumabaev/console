import type { Locale } from "@/types/landing";

export type PlatformPagesCopy = {
  stores: {
    searchPlaceholder: string;
    columns: { id: string; name: string; role: string };
    empty: { title: string; description: string };
    emptySearch: { title: string; description: string };
  };
  bots: {
    searchPlaceholder: string;
    columns: { store: string; bot: string; username: string; status: string };
    running: string;
    stopped: string;
    empty: { title: string; description: string };
    emptySearch: { title: string; description: string };
  };
};

const copy: Record<Locale, PlatformPagesCopy> = {
  en: {
    stores: {
      searchPlaceholder: "Search by store name",
      columns: { id: "ID", name: "Store", role: "Role" },
      empty: {
        title: "No stores yet",
        description: "When merchants register, their stores will appear here.",
      },
      emptySearch: {
        title: "No stores found",
        description: "Try another search query.",
      },
    },
    bots: {
      searchPlaceholder: "Search store or @username",
      columns: { store: "Store", bot: "Bot", username: "Username", status: "Status" },
      running: "Running",
      stopped: "Stopped",
      empty: {
        title: "No Telegram bots",
        description: "Bots show up here after a store connects a token.",
      },
      emptySearch: {
        title: "No bots found",
        description: "Try another search or clear the store filter.",
      },
    },
  },
  ru: {
    stores: {
      searchPlaceholder: "Поиск по названию магазина",
      columns: { id: "ID", name: "Магазин", role: "Роль" },
      empty: {
        title: "Пока нет магазинов",
        description: "Когда владельцы зарегистрируются, магазины появятся здесь.",
      },
      emptySearch: {
        title: "Магазины не найдены",
        description: "Попробуйте другой поисковый запрос.",
      },
    },
    bots: {
      searchPlaceholder: "Поиск: магазин или @username",
      columns: { store: "Магазин", bot: "Бот", username: "Юзернейм", status: "Статус" },
      running: "Работает",
      stopped: "Остановлен",
      empty: {
        title: "Нет Telegram-ботов",
        description: "Боты появятся, когда магазин подключит токен.",
      },
      emptySearch: {
        title: "Боты не найдены",
        description: "Смените поиск или сбросьте фильтр магазина.",
      },
    },
  },
  uz: {
    stores: {
      searchPlaceholder: "Do‘kon nomi bo‘yicha qidirish",
      columns: { id: "ID", name: "Do‘kon", role: "Rol" },
      empty: {
        title: "Hozircha do‘konlar yo‘q",
        description: "Savdogarlar ro‘yxatdan o‘tgach, do‘konlar shu yerda ko‘rinadi.",
      },
      emptySearch: {
        title: "Do‘kon topilmadi",
        description: "Boshqa qidiruv so‘zini sinab ko‘ring.",
      },
    },
    bots: {
      searchPlaceholder: "Do‘kon yoki @username qidirish",
      columns: { store: "Do‘kon", bot: "Bot", username: "Username", status: "Holat" },
      running: "Ishlayapti",
      stopped: "To‘xtatilgan",
      empty: {
        title: "Telegram-botlar yo‘q",
        description: "Do‘kon token ulagach, botlar shu yerda paydo bo‘ladi.",
      },
      emptySearch: {
        title: "Bot topilmadi",
        description: "Qidiruvni o‘zgartiring yoki do‘kon filtrini tozalang.",
      },
    },
  },
};

export function getPlatformPagesCopy(locale: Locale): PlatformPagesCopy {
  return copy[locale];
}