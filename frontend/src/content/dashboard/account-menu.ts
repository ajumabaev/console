import type { Locale } from "@/types/landing";

export type AccountMenuCopy = {
  fallbackName: string;
  language: string;
  languageBack: string;
  theme: string;
  themeBack: string;
  themeSystem: string;
  themeLight: string;
  themeDark: string;
  logout: string;
};

export const accountMenuCopy: Record<Locale, AccountMenuCopy> = {
  en: {
    fallbackName: "Account",
    language: "Language",
    languageBack: "Back",
    theme: "Theme",
    themeBack: "Back",
    themeSystem: "System",
    themeLight: "Light",
    themeDark: "Dark",
    logout: "Log out",
  },
  ru: {
    fallbackName: "Аккаунт",
    language: "Язык",
    languageBack: "Назад",
    theme: "Тема",
    themeBack: "Назад",
    themeSystem: "Система",
    themeLight: "Светлая",
    themeDark: "Тёмная",
    logout: "Выйти",
  },
  uz: {
    fallbackName: "Akkount",
    language: "Til",
    languageBack: "Orqaga",
    theme: "Mavzu",
    themeBack: "Orqaga",
    themeSystem: "Sistema",
    themeLight: "Yorug‘",
    themeDark: "Qorong‘u",
    logout: "Chiqish",
  },
};

export function getAccountMenuCopy(locale: Locale): AccountMenuCopy {
  return accountMenuCopy[locale];
}
