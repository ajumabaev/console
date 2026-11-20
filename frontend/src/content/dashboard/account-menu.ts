import type { Locale } from "@/types/landing";

export type AccountMenuCopy = {
  fallbackName: string;
  language: string;
  languageBack: string;
  sheetLanguage: string;
  theme: string;
  themeBack: string;
  sheetTheme: string;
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
    sheetLanguage: "Choose language",
    theme: "Theme",
    themeBack: "Back",
    sheetTheme: "Choose theme",
    themeSystem: "System",
    themeLight: "Light",
    themeDark: "Dark",
    logout: "Log out",
  },
  ru: {
    fallbackName: "Аккаунт",
    language: "Язык",
    languageBack: "Назад",
    sheetLanguage: "Выберите язык",
    theme: "Тема",
    themeBack: "Назад",
    sheetTheme: "Выберите тему",
    themeSystem: "Система",
    themeLight: "Светлая",
    themeDark: "Тёмная",
    logout: "Выйти",
  },
  uz: {
    fallbackName: "Akkount",
    language: "Til",
    languageBack: "Orqaga",
    sheetLanguage: "Tilni tanlang",
    theme: "Mavzu",
    themeBack: "Orqaga",
    sheetTheme: "Mavzuni tanlang",
    themeSystem: "Sistema",
    themeLight: "Yorug‘",
    themeDark: "Qorong‘u",
    logout: "Chiqish",
  },
};

export function getAccountMenuCopy(locale: Locale): AccountMenuCopy {
  return accountMenuCopy[locale];
}
