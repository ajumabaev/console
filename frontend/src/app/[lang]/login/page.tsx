import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { LoginReasonToast } from "@/components/auth/login-reason-toast";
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
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{
    next?: string | string[];
    demo_status?: string | string[];
    reason?: string | string[];
  }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const query = await searchParams;
  const nextPath = Array.isArray(query.next) ? query.next[0] : query.next;
  const demoStatus = Array.isArray(query.demo_status)
    ? query.demo_status[0]
    : query.demo_status;
  const reason = Array.isArray(query.reason) ? query.reason[0] : query.reason;
  const kickedOut = reason === "auth" || reason === "session_expired";

  // Explicit kick-out: never bounce back to dashboard (proxy clears cookies).
  if (!kickedOut) {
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
  }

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
      <Suspense fallback={null}>
        <LoginReasonToast copy={copy} reason={reason} />
      </Suspense>
      <LoginForm
        copy={copy}
        locale={lang}
        nextPath={nextPath}
        demoStatus={demoStatus}
      />
    </AuthShell>
  );
}
