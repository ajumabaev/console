import { landingEn } from "@/content/landing/en";
import { landingRu } from "@/content/landing/ru";
import { landingUz } from "@/content/landing/uz";
import { DEFAULT_LOCALE } from "@/lib/locale";
import type { LandingContent, Locale } from "@/types/landing";

const catalog: Record<Locale, LandingContent> = {
  uz: landingUz,
  ru: landingRu,
  en: landingEn,
};

export function getLandingContent(locale: Locale = DEFAULT_LOCALE): LandingContent {
  return catalog[locale] ?? catalog[DEFAULT_LOCALE];
}

export { landingEn, landingRu, landingUz };
