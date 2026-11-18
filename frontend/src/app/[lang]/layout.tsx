import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { SetHtmlLang } from "@/components/providers/set-html-lang";
import { getLandingContent } from "@/content/landing";
import { LOCALES, isLocale, languageAlternates } from "@/lib/locale";
import type { Locale } from "@/types/landing";

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

const OG_LOCALES: Record<Locale, string> = {
  en: "en_US",
  ru: "ru_RU",
  uz: "uz_UZ",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const content = getLandingContent(lang);
  return {
    title: content.meta.title,
    description: content.meta.description,
    alternates: {
      canonical: `/${lang}`,
      languages: languageAlternates("/"),
    },
    openGraph: {
      title: content.meta.title,
      description: content.meta.description,
      url: `${content.meta.siteUrl}/${lang}`,
      siteName: "StoreBox",
      locale: OG_LOCALES[lang],
      type: "website",
      images: [
        {
          url: "/web-app-manifest-512x512.png",
          width: 512,
          height: 512,
          alt: "StoreBox",
        },
      ],
    },
  };
}

export default async function LangLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return (
    <>
      <SetHtmlLang locale={lang} />
      {children}
    </>
  );
}
