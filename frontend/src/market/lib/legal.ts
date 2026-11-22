import type { Locale } from "@/market/lib/i18n/locale";
import * as legalEn from "@/market/content/legal/en";
import * as legalRu from "@/market/content/legal/ru";
import * as legalUz from "@/market/content/legal/uz";

export type { FaqItem, LegalSection, LegalDoc, CareNotice } from "@/market/lib/legal-types";

type LegalCopy = {
  faqIntro: string;
  faqItems: import("@/market/lib/legal-types").FaqItem[];
  shippingNotice: import("@/market/lib/legal-types").CareNotice;
  terms: import("@/market/lib/legal-types").LegalDoc;
  privacy: import("@/market/lib/legal-types").LegalDoc;
  cookies: import("@/market/lib/legal-types").LegalDoc;
};

const COPY: Record<Locale, LegalCopy> = {
  en: {
    faqIntro: legalEn.enFaqIntro,
    faqItems: legalEn.enFaqItems,
    shippingNotice: legalEn.enShippingNotice,
    terms: legalEn.enTerms,
    privacy: legalEn.enPrivacy,
    cookies: legalEn.enCookies,
  },
  ru: {
    faqIntro: legalRu.ruFaqIntro,
    faqItems: legalRu.ruFaqItems,
    shippingNotice: legalRu.ruShippingNotice,
    terms: legalRu.ruTerms,
    privacy: legalRu.ruPrivacy,
    cookies: legalRu.ruCookies,
  },
  uz: {
    faqIntro: legalUz.uzFaqIntro,
    faqItems: legalUz.uzFaqItems,
    shippingNotice: legalUz.uzShippingNotice,
    terms: legalUz.uzTerms,
    privacy: legalUz.uzPrivacy,
    cookies: legalUz.uzCookies,
  },
};

export function getFaq(locale: Locale): { intro: string; items: import("@/market/lib/legal-types").FaqItem[] } {
  const copy = COPY[locale];
  return { intro: copy.faqIntro, items: copy.faqItems };
}

export function getCareNotice(locale: Locale, kind: "shipping"): import("@/market/lib/legal-types").CareNotice {
  if (kind !== "shipping") return COPY[locale].shippingNotice;
  return COPY[locale].shippingNotice;
}

export function getLegalDoc(locale: Locale, kind: "terms" | "privacy" | "cookies"): import("@/market/lib/legal-types").LegalDoc {
  return COPY[locale][kind];
}