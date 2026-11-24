import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { QueryCacheHydrate } from "@/components/dashboard/query-cache-hydrate";
import { getDashboardCopy } from "@/content/dashboard/messages";
import {
  AUTH_SESSION_COOKIE,
  parseAuthSession,
  resolveGateDecision,
} from "@/lib/auth-session";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return {
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: {
        index: false,
        follow: false,
        noimageindex: true,
      },
    },
  };
}

/** Fast layout: cookie gate only — no server `/me` on soft-nav (client cache + fetch). */
export default async function DashboardLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const cookieStore = await cookies();
  const session = parseAuthSession(
    cookieStore.get(AUTH_SESSION_COOKIE)?.value,
  );
  const decision = resolveGateDecision(session);

  if (decision === "login" || decision === "expired") {
    const reason =
      decision === "expired" ? "session_expired" : "auth";
    const next = encodeURIComponent(`/${lang}/dashboard`);
    redirect(`/${lang}/login?reason=${reason}&next=${next}`);
  }
  if (decision === "maintenance") {
    redirect(`/${lang}/status/maintenance`);
  }
  if (decision === "blocked") {
    redirect(`/${lang}/status/blocked`);
  }
  if (decision === "frozen") {
    redirect(`/${lang}/status/frozen`);
  }

  const copy = getDashboardCopy(lang);

  return (
    <>
      <QueryCacheHydrate />
      <DashboardShell
        copy={copy}
        locale={lang}
        meShellLoaded={false}
        permissions={null}
        isPlatformAdmin={false}
        stores={[]}
        currentStoreId={null}
        plan={null}
        navBadges={{ orders: 0, customers: 0 }}
        marketSetup={null}
        userTimezone={null}
        userLocale={null}
        userFirstName={null}
        userLastName={null}
      >
        {children}
      </DashboardShell>
    </>
  );
}