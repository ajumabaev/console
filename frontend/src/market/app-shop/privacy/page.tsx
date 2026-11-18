import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LegalDocumentView } from "@/market/components/legal/legal-document-view";
import { dictionaries } from "@/market/lib/i18n";
import { isLocale } from "@/market/lib/i18n/locale";
import { getLegalDoc } from "@/market/lib/legal";
import { languageAlternates } from "@/market/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = dictionaries[lang];
  return {
    title: t.privacyPolicy,
    description: getLegalDoc(lang, "privacy").intro,
    alternates: {
      canonical: `/${lang}/privacy`,
      languages: languageAlternates("/privacy"),
    },
  };
}

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <LegalDocumentView locale={lang} kind="privacy" />;
}
