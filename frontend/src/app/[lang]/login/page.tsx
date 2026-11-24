import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginPageClient } from "@/components/auth/login-page-client";
import { LoginForm } from "@/components/auth/login-form";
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
    title: `${copy.loginTitle} · StoreBox`,
    description: copy.loginSubtitle,
    alternates: {
      canonical: `/${lang}/login`,
      languages: languageAlternates("/login"),
    },
  };
}

export default async function LoginPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const copy = authCopy[lang];
  const homeHref = localizePath("/", lang);
  const logoAlt = getLandingContent(lang).header.logoAlt;
  // Auth help text is fixed — kick-out reasons go to toast only, never subtitle.
  const helpText = copy.loginSubtitle;

  return (
    <AuthShell
      locale={lang}
      logoAlt={logoAlt}
      homeHref={homeHref}
      title={copy.loginTitle}
      subtitle={helpText}
    >
      <Suspense
        fallback={
          <LoginForm copy={copy} locale={lang} nextPath={null} demoStatus={null} />
        }
      >
        <LoginPageClient copy={copy} locale={lang} />
      </Suspense>
    </AuthShell>
  );
}
