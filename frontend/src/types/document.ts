import type { Locale } from "@/types/landing";

export const DOCUMENT_SLUGS = ["terms", "privacy", "cookies"] as const;

export type DocumentSlug = (typeof DOCUMENT_SLUGS)[number];

export type DocumentSection = {
  heading: string;
  paragraphs: string[];
};

export type LegalDocument = {
  slug: DocumentSlug;
  title: string;
  intro: string;
  updated: string;
  sections: DocumentSection[];
};

export type DocumentUi = {
  eyebrow: string;
  updatedLabel: string;
  relatedLabel: string;
  backHome: string;
};

export type LegalBundle = {
  ui: DocumentUi;
  docs: Record<DocumentSlug, LegalDocument>;
};

export type { Locale };
