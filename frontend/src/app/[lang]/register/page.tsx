import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { RegisterAuth } from "@/components/auth/register-auth";
import { authCopy } from "@/content/auth/messages";
import { getLandingContent } from "@/content/landing";
import { isLocale, languageAlternates, localizePath } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const copy = authCopy[lang];
  return {
    title: `${copy.registerTitle} · StoreBox`,
    description: copy.registerSubtitle,
    alternates: {
      canonical: `/${lang}/register`,
      languages: languageAlternates("/register"),
    },
  };
}

export default async function RegisterPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const copy = authCopy[lang];
  const homeHref = localizePath("/", lang);
  const logoAlt = getLandingContent(lang).header.logoAlt;

  return (
    <RegisterAuth
      copy={copy}
      locale={lang}
      logoAlt={logoAlt}
      homeHref={homeHref}
    />
  );
}
