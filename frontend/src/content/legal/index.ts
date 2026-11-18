import { legalEn } from "@/content/legal/en";
import { legalRu } from "@/content/legal/ru";
import { legalUz } from "@/content/legal/uz";
import { DEFAULT_LOCALE } from "@/lib/locale";
import {
  DOCUMENT_SLUGS,
  type DocumentSlug,
  type LegalBundle,
  type LegalDocument,
} from "@/types/document";
import type { Locale } from "@/types/landing";

const catalog: Record<Locale, LegalBundle> = {
  en: legalEn,
  ru: legalRu,
  uz: legalUz,
};

export function isDocumentSlug(value: string): value is DocumentSlug {
  return (DOCUMENT_SLUGS as readonly string[]).includes(value);
}

export function getLegalBundle(locale: Locale = DEFAULT_LOCALE): LegalBundle {
  return catalog[locale] ?? catalog[DEFAULT_LOCALE];
}

export function getLegalDocument(
  locale: Locale,
  slug: DocumentSlug,
): LegalDocument {
  return getLegalBundle(locale).docs[slug];
}

export function getRelatedDocuments(
  locale: Locale,
  slug: DocumentSlug,
): LegalDocument[] {
  return DOCUMENT_SLUGS.filter((item) => item !== slug).map(
    (item) => getLegalBundle(locale).docs[item],
  );
}

export { DOCUMENT_SLUGS };
