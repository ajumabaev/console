import type { Locale } from "@/types/landing";

export type PlatformFilterCopy = {
  allStores: string;
  storeSheet: string;
};

const copy: Record<Locale, PlatformFilterCopy> = {
  en: {
    allStores: "All stores",
    storeSheet: "Choose store",
  },
  ru: {
    allStores: "Все магазины",
    storeSheet: "Выберите магазин",
  },
  uz: {
    allStores: "Barcha doʻkonlar",
    storeSheet: "Doʻkonni tanlang",
  },
};

export function getPlatformFilterCopy(locale: Locale): PlatformFilterCopy {
  return copy[locale];
}