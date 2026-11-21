import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { RegisterAuth } from "@/components/auth/register-auth";
import { authCopy } from "@/content/auth/messages";
import { getLandingContent } from "@/content/landing";
import {
  AUTH_SESSION_COOKIE,
  isDesignMode,
  parseAuthSession,
  resolveGateDecision,
} from "@/lib/auth-session";
import { isLocale, languageAlternates, localizePath } from "@/lib/locale";

const ACCESS_COOKIE = "storebox_access";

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

  const cookieStore = await cookies();
  const session = parseAuthSession(
    cookieStore.get(AUTH_SESSION_COOKIE)?.value,
  );
  const hasAccess = Boolean(cookieStore.get(ACCESS_COOKIE)?.value);
  if (
    resolveGateDecision(session) === "ok" &&
    (isDesignMode() || hasAccess)
  ) {
    redirect(`/${lang}/dashboard`);
  }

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
