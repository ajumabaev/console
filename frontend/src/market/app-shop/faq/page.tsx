import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FaqList } from "@/market/components/legal/faq-list";
import { LegalPage } from "@/market/components/legal/legal-page";
import { dictionaries } from "@/market/lib/i18n";
import { isLocale } from "@/market/lib/i18n/locale";
import { getFaq } from "@/market/lib/legal";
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
    title: t.footerFaq,
    description: getFaq(lang).intro,
    alternates: {
      canonical: `/${lang}/faq`,
      languages: languageAlternates("/faq"),
    },
  };
}

export default async function FaqPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = dictionaries[lang];
  const faq = getFaq(lang);

  return (
    <LegalPage
      locale={lang}
      eyebrow={t.footerClientCare}
      title={t.footerFaq}
      intro={faq.intro}
      related={[
        { href: "/terms", label: t.termsOfUse },
        { href: "/privacy", label: t.privacyPolicy },
        { href: "/cookies", label: t.cookies },
      ]}
    >
      <FaqList items={faq.items} />
    </LegalPage>
  );
}
