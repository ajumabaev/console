import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LegalPage } from "@/market/components/legal/legal-page";
import { dictionaries } from "@/market/lib/i18n";
import { isLocale } from "@/market/lib/i18n/locale";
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
    title: t.aboutTitle,
    description: t.aboutIntro,
    alternates: {
      canonical: `/${lang}/about`,
      languages: languageAlternates("/about"),
    },
  };
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = dictionaries[lang];

  return (
    <LegalPage
      locale={lang}
      eyebrow={t.brand}
      title={t.aboutTitle}
      intro={t.aboutIntro}
      related={[
        { href: "/contact", label: t.contactTitle },
        { href: "/catalog", label: t.catalog || "Catalog" },
      ]}
    >
      <div className="space-y-6 font-sans text-[14px] font-normal leading-[1.75] tracking-body text-muted md:text-[15px]">
        <p>{t.aboutBody1}</p>
        <p>{t.aboutBody2}</p>
      </div>
    </LegalPage>
  );
}
