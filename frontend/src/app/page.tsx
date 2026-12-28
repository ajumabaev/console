import { cookies, headers } from "next/headers";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { LoginPageClient } from "@/components/auth/login-page-client";
import { authCopy } from "@/content/auth/messages";
import { getLandingContent } from "@/content/landing";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, parseAcceptLanguage } from "@/lib/locale";

export default async function LoginHomePage() {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const stored = cookieStore.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(stored)
    ? stored
    : parseAcceptLanguage(headerStore.get("accept-language")) ?? DEFAULT_LOCALE;
  const copy = authCopy[locale];
  return (
    <AuthShell
      locale={locale}
      logoAlt={getLandingContent(locale).header.logoAlt}
      homeHref="/"
      title={copy.loginTitle}
      subtitle={copy.loginSubtitle}
    >
      <Suspense fallback={<LoginForm copy={copy} locale={locale} nextPath={null} demoStatus={null} />}>
        <LoginPageClient copy={copy} locale={locale} />
      </Suspense>
    </AuthShell>
  );
}
