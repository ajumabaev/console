"use client";

import { CaretRight } from "@phosphor-icons/react";
import { usePathname } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";

import { useAuth } from "@/market/components/auth/auth-provider";
import { Button } from "@/market/components/ui/button";
import { LocalizedLink, useLocalizedRouter } from "@/market/components/ui/localized-link";
import { ProfileHubSkeleton } from "@/market/components/ui/skeleton";
import { cn } from "@/market/lib/cn";
import { dictionaries } from "@/market/lib/i18n";
import { stripLocale } from "@/market/lib/i18n/locale";
import { AUTH_BUSY_MIN_MS, withMinDelay } from "@/market/lib/min-delay";
import { useClientLocale } from "@/market/lib/use-client-locale";

const ProfileBackContext = createContext<string | null>(null);

export function useProfileBackHref() {
  return useContext(ProfileBackContext);
}

function AccountMenu({ ready }: { ready: boolean }) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const { user, logout } = useAuth();
  const router = useLocalizedRouter();
  const path = stripLocale(usePathname());
  const onOrders = path === "/orders" || path.startsWith("/orders/");
  const onSettings = path.startsWith("/settings");
  const [busy, setBusy] = useState(false);
  const hasName = Boolean(user?.display_name?.trim());

  const onLogout = async () => {
    setBusy(true);
    try {
      await withMinDelay(AUTH_BUSY_MIN_MS, () => logout());
      router.replace("/");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="site-wrap py-8">
      {hasName ? (
        <>
          <p className="font-sans text-[10px] font-normal uppercase tracking-[0.28em] text-ink/40">{t.accountTitle}</p>
          <p className="mt-4 font-display text-xl font-extrabold tracking-tight text-ink">{user?.display_name}</p>
        </>
      ) : null}

      <nav className={cn(hasName ? "mt-8 border-t border-ink/10" : null)} aria-label={t.accountTitle}>
        <NavLink href="/orders" label={t.orders} active={onOrders} />
        <NavLink href="/settings" label={t.settings} active={onSettings} />
      </nav>

      {user ? (
        <div className="mt-10">
          <Button variant="secondary" className="w-full" loading={busy} disabled={!ready} onClick={() => void onLogout()}>
            {t.signOut}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Shared account chrome for /profile, /orders, /settings — mobile-only (StarPay shell).
 * Gate owns Telegram auth; do not re-prompt sign-in here.
 */
export function AccountFrame({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const path = stripLocale(usePathname());
  const isHub = path === "/profile";
  const ready = !loading && Boolean(user);
  const isOrdersList = path === "/orders";
  const isOrderDetail = /^\/orders\/[^/]+$/.test(path);
  const isOrderSuccess = /^\/orders\/[^/]+\/success$/.test(path);
  const backHref = isOrderDetail || isOrderSuccess
    ? "/orders"
    : isHub || isOrdersList
      ? null
      : "/profile";

  if (loading) {
    return <ProfileHubSkeleton />;
  }

  return (
    <ProfileBackContext.Provider value={backHref}>
      <main
        className={cn(
          "pt-[var(--header-h)]",
          isOrderDetail || isOrderSuccess ? "min-h-dvh bg-stone" : "bg-cream",
        )}
      >
        {isHub ? (
          <AccountMenu ready={ready} />
        ) : isOrdersList || isOrderDetail || isOrderSuccess ? (
          children
        ) : (
          <div className="site-wrap py-6">{children}</div>
        )}
      </main>
    </ProfileBackContext.Provider>
  );
}

/** @deprecated Prefer AccountFrame layout; kept for dev skeleton overlays. */
export function ProfileShell({
  children,
  backHref = "/profile",
}: {
  children: ReactNode;
  backHref?: string;
}) {
  return (
    <ProfileBackContext.Provider value={backHref}>
      <main className="bg-cream pt-[var(--header-h)]">
        <div className="site-wrap py-6">{children}</div>
      </main>
    </ProfileBackContext.Provider>
  );
}

function NavLink({ href, label, active }: { href: string; label: string; active: boolean }) {
  return (
    <LocalizedLink
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center justify-between gap-6 border-b border-ink/10 py-5 no-underline transition-colors",
        active ? "text-ink" : "text-muted hover:text-ink",
      )}
    >
      <span className="font-sans text-[11px] font-normal uppercase tracking-[0.2em]">{label}</span>
      <CaretRight weight="thin" size={16} className={cn("shrink-0", active ? "text-ink" : "text-ink/35")} />
    </LocalizedLink>
  );
}
