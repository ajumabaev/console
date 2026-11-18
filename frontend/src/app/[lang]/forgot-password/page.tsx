import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ForgotPasswordView } from "@/components/auth/forgot-password-view";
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
    title: `${copy.recovery.title} · StoreBox`,
    description: copy.recovery.phoneSubtitle,
    alternates: {
      canonical: `/${lang}/forgot-password`,
      languages: languageAlternates("/forgot-password"),
    },
  };
}

export default async function ForgotPasswordPage({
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
    <ForgotPasswordView
      copy={copy}
      locale={lang}
      logoAlt={logoAlt}
      homeHref={homeHref}
    />
  );
}
