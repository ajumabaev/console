import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";

import { OpsShell } from "@/components/ops/ops-shell";
import {
  AUTH_SESSION_COOKIE,
  parseAuthSession,
  resolveGateDecision,
} from "@/lib/auth-session";
import { isLocale } from "@/lib/locale";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function OpsLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const cookieStore = await cookies();
  const session = parseAuthSession(cookieStore.get(AUTH_SESSION_COOKIE)?.value);
  const decision = resolveGateDecision(session);

  if (decision === "login" || decision === "expired") {
    const reason = decision === "expired" ? "session_expired" : "auth";
    const next = encodeURIComponent(`/${lang}/all`);
    redirect(`/${lang}/login?reason=${reason}&next=${next}`);
  }
  if (decision === "maintenance") redirect(`/${lang}/status/maintenance`);
  if (decision === "blocked") redirect(`/${lang}/status/blocked`);
  if (decision === "frozen") redirect(`/${lang}/status/frozen`);

  return <OpsShell>{children}</OpsShell>;
}
