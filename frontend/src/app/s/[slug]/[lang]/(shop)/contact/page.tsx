import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LegalPage } from "@/market/components/legal/legal-page";
import { getPublicConfig } from "@/market/lib/api-server";
import { contactFromCopy } from "@/market/lib/contact";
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
    title: t.contactTitle,
    description: t.contactIntro,
    alternates: {
      canonical: `/${lang}/contact`,
      languages: languageAlternates("/contact"),
    },
  };
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ slug: string; lang: string }>;
}) {
  const { slug, lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = dictionaries[lang];
  const config = await getPublicConfig(lang, slug);
  const contact = contactFromCopy(config.copy || {});

  return (
    <LegalPage
      locale={lang}
      eyebrow={t.brand}
      title={t.contactTitle}
      intro={t.contactIntro}
      related={[
        { href: "/about", label: t.aboutTitle },
        { href: "/faq", label: t.footerFaq },
      ]}
    >
      <div className="space-y-5 font-sans text-[14px] font-normal leading-[1.75] tracking-wide text-ink md:text-[15px]">
        <p className="text-muted">{t.contactPageHint}</p>
        <ul className="space-y-3">
          {contact.email ? (
            <li>
              <a className="link-line pb-0.5" href={`mailto:${contact.email}`}>
                {contact.email}
              </a>
            </li>
          ) : null}
          {contact.phone ? (
            <li>
              <a className="link-line pb-0.5" href={`tel:${contact.phone.replace(/\s+/g, "")}`}>
                {contact.phone}
              </a>
            </li>
          ) : null}
          {contact.telegram ? (
            <li>
              <a className="link-line pb-0.5" href={contact.telegram} target="_blank" rel="noreferrer">
                Telegram
              </a>
            </li>
          ) : null}
          {contact.instagram ? (
            <li>
              <a className="link-line pb-0.5" href={contact.instagram} target="_blank" rel="noreferrer">
                Instagram
              </a>
            </li>
          ) : null}
        </ul>
      </div>
    </LegalPage>
  );
}
