import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import Script from "next/script";
import type { ReactNode } from "react";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { QueryCacheHydrate } from "@/components/dashboard/query-cache-hydrate";
import { getDashboardCopy } from "@/content/dashboard/messages";
import { ApiError, apiFetchServer } from "@/lib/api-client";
import {
  AUTH_SESSION_COOKIE,
  parseAuthSession,
  resolveGateDecision,
} from "@/lib/auth-session";
import { isLocale } from "@/lib/locale";
import type { MeShellResponse, StoresListResponse } from "@/types/api";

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

  let me: MeShellResponse | null = null;
  let stores: StoresListResponse | null = null;
  let meLoaded = false;
  try {
    me = await apiFetchServer<MeShellResponse>("/api/me?view=shell");
    meLoaded = true;
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401 || error.code === "DASHBOARD_FORBIDDEN") {
        // Proxy clears auth cookies on /login?reason=auth (avoids redirect loop).
        const next = encodeURIComponent(`/${lang}/dashboard`);
        redirect(`/${lang}/login?reason=auth&next=${next}`);
      }
      if (error.code === "USER_BLOCKED") {
        redirect(`/${lang}/status/blocked`);
      }
      if (error.code === "MAINTENANCE_MODE") {
        redirect(`/${lang}/status/maintenance`);
      }
    }
    meLoaded = false;
  }

  if (meLoaded) {
    try {
      stores = await apiFetchServer<StoresListResponse>("/api/stores");
    } catch {
      stores = me?.stores ? { items: me.stores } : null;
    }
  }

  const copy = getDashboardCopy(lang);
  const permissions = meLoaded && me ? me.permissions : null;
  const isPlatformAdmin = me?.is_platform_admin ?? false;
  const storeItems = stores?.items ?? me?.stores ?? [];

  return (
    <>
      {/* Before paint: prevent document scrollbar flash next to shell scroller. */}
      <Script
        id="storebox-dashboard-scroll-lock"
        strategy="beforeInteractive"
        dangerouslySetInnerHTML={{
          __html:
            'document.documentElement.classList.add("dashboard-scroll-lock");',
        }}
      />
      <QueryCacheHydrate meShell={me} stores={stores} />
      <DashboardShell
        copy={copy}
        locale={lang}
        permissions={permissions}
        isPlatformAdmin={isPlatformAdmin}
        stores={storeItems}
        currentStoreId={me?.current_store?.id ?? null}
        plan={me?.plan ?? null}
        navBadges={me?.nav_badges ?? { orders: 0, customers: 0 }}
        marketSetup={me?.market_setup ?? null}
        userTimezone={me?.timezone ?? null}
        userLocale={me?.locale ?? null}
        userFirstName={me?.first_name ?? null}
        userLastName={me?.last_name ?? null}
      >
        {children}
      </DashboardShell>
    </>
  );
}
