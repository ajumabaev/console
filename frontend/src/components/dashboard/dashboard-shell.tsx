"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";

import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { PreferenceSync } from "@/components/dashboard/preference-sync";
import { DashboardRouteWarmup } from "@/components/dashboard/dashboard-route-warmup";
import { MarketGateModal } from "@/components/dashboard/market-gate-modal";
import { PlanGateModal } from "@/components/dashboard/plan-gate-modal";
import {
  DASHBOARD_NAV_ORDER,
  type DashboardCopy,
  type DashboardNavKey,
  dashboardNavHref,
} from "@/content/dashboard/messages";
import { getCategoryCreateCopy } from "@/content/dashboard/category-create";
import { getCategoryEditCopy } from "@/content/dashboard/category-edit";
import { getProductCreateCopy } from "@/content/dashboard/product-create";
import { showToast } from "@/components/toast/toast-provider";
import { ApiError } from "@/lib/api-client";
import {
  completeStoreSetup,
  fetchMeShell,
  postNavSeen,
  selectBillingPlan,
} from "@/lib/api-queries";
import { PLAN_REQUIRED_EVENT } from "@/lib/dashboard-query-error";
import { filterDashboardNav } from "@/lib/dashboard-permissions";
import { getLocaleFromPathname, localizePath } from "@/lib/locale";
import {
  SIDEBAR_DEFAULT_WIDTH,
  getClientSidebarWidth,
  persistSidebarWidth,
} from "@/lib/sidebar";
import {
  QUERY_KEYS,
  markQueryCacheStale,
  peekQueryCache,
  writeQueryCache,
} from "@/lib/query-cache";
import { useLocalizedRouter } from "@/components/ui/localized-link";
import type {
  MarketSetup,
  MePlan,
  MeShellResponse,
  MeStoreSummary,
  NavBadges,
  PlanCode,
} from "@/types/api";
import type { Locale } from "@/types/landing";

const EMPTY_MARKET_SETUP: MarketSetup = {
  required: false,
  store_name: "",
  description: "",
  bot_username: "",
  has_token: false,
  notify_telegram: "",
};

function formatUserDisplayName(
  firstName: string | null | undefined,
  lastName: string | null | undefined,
): string {
  return [firstName, lastName]
    .map((part) => (part ?? "").trim())
    .filter(Boolean)
    .join(" ");
}

type DashboardShellProps = {
  copy: DashboardCopy;
  locale: Locale;
  permissions?: readonly string[] | null;
  isPlatformAdmin?: boolean;
  stores?: readonly MeStoreSummary[];
  currentStoreId?: number | null;
  plan?: MePlan | null;
  navBadges?: NavBadges;
  marketSetup?: MarketSetup | null;
  userTimezone?: string | null;
  userLocale?: string | null;
  userFirstName?: string | null;
  userLastName?: string | null;
  children: ReactNode;
};

function resolveNavKey(pathname: string, locale: Locale): DashboardNavKey {
  for (const key of DASHBOARD_NAV_ORDER) {
    const href = localizePath(dashboardNavHref(key), locale);
    if (key === "home") {
      if (pathname === href || pathname === `${href}/`) return key;
      continue;
    }
    if (pathname === href || pathname.startsWith(`${href}/`)) return key;
  }
  return "home";
}

function pathMatches(pathname: string, href: string): boolean {
  return pathname === href || pathname === `${href}/`;
}

function resolvePageTitle(
  pathname: string,
  locale: Locale,
  navKey: DashboardNavKey,
  copy: DashboardCopy,
): string {
  if (pathMatches(pathname, localizePath("/dashboard/products/new", locale))) {
    return getProductCreateCopy(locale).title;
  }
  if (pathMatches(pathname, localizePath("/dashboard/categories/new", locale))) {
    return getCategoryCreateCopy(locale).title;
  }
  const categoriesBase = localizePath("/dashboard/categories", locale);
  if (
    pathname.startsWith(`${categoriesBase}/`) &&
    !pathMatches(pathname, localizePath("/dashboard/categories/new", locale))
  ) {
    return getCategoryEditCopy(locale).title;
  }
  return copy.pageTitles[navKey];
}

function isPlanLocked(plan: MePlan | null | undefined): boolean {
  if (!plan) return false;
  return plan.status === "none" || plan.status === "expired";
}

export function DashboardShell({
  copy,
  locale,
  permissions = null,
  isPlatformAdmin = false,
  stores = [],
  currentStoreId = null,
  plan: planProp = null,
  navBadges: navBadgesProp = { orders: 0, customers: 0 },
  marketSetup: marketSetupProp = null,
  userTimezone = null,
  userLocale = null,
  userFirstName = null,
  userLastName = null,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useLocalizedRouter();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR_DEFAULT_WIDTH);
  const [sidebarReady, setSidebarReady] = useState(false);
  const [plan, setPlan] = useState<MePlan | null>(planProp);
  const [navBadges, setNavBadges] = useState<NavBadges>(navBadgesProp);
  const [marketSetup, setMarketSetup] = useState<MarketSetup>(
    marketSetupProp ?? EMPTY_MARKET_SETUP,
  );
  const [manageOpen, setManageOpen] = useState(false);
  const [forcePlanModal, setForcePlanModal] = useState(false);
  const [selectingPlan, setSelectingPlan] = useState(false);
  const [submittingSetup, setSubmittingSetup] = useState(false);
  const [userDisplayName, setUserDisplayName] = useState(() =>
    formatUserDisplayName(userFirstName, userLastName),
  );

  useLayoutEffect(() => {
    const width = getClientSidebarWidth();
    setSidebarWidth(width);
    persistSidebarWidth(width);
    setSidebarReady(true);
  }, []);

  useEffect(() => {
    setPlan(planProp);
    if (planProp?.status === "active") setForcePlanModal(false);
  }, [planProp]);

  useEffect(() => {
    setNavBadges(navBadgesProp);
  }, [navBadgesProp]);

  useEffect(() => {
    setMarketSetup(marketSetupProp ?? EMPTY_MARKET_SETUP);
  }, [marketSetupProp]);

  useEffect(() => {
    setUserDisplayName(formatUserDisplayName(userFirstName, userLastName));
  }, [userFirstName, userLastName]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("plan") === "required") {
      setForcePlanModal(true);
      setManageOpen(true);
      router.replace("/dashboard");
    }
  }, [router]);

  useEffect(() => {
    const onPlanRequired = () => {
      setForcePlanModal(true);
      setManageOpen(true);
      router.replace("/dashboard");
    };
    window.addEventListener(PLAN_REQUIRED_EVENT, onPlanRequired);
    return () => window.removeEventListener(PLAN_REQUIRED_EVENT, onPlanRequired);
  }, [router]);

  const pathLocale = getLocaleFromPathname(pathname) ?? locale;
  const navKeys = useMemo(
    () =>
      filterDashboardNav(DASHBOARD_NAV_ORDER, permissions, { isPlatformAdmin }),
    [permissions, isPlatformAdmin],
  );
  const navKey = useMemo(
    () => resolveNavKey(pathname, pathLocale),
    [pathname, pathLocale],
  );
  const pageTitle = useMemo(
    () => resolvePageTitle(pathname, pathLocale, navKey, copy),
    [pathname, pathLocale, navKey, copy],
  );
  const planLocked = isPlanLocked(plan) || forcePlanModal;
  const marketLocked = !planLocked && marketSetup.required;
  const blockingModal = planLocked;
  const modalOpen = blockingModal || manageOpen;

  useLayoutEffect(() => {
    /* Keep class in sync for soft-nav; first paint is locked by layout boot script. */
    const html = document.documentElement;
    html.classList.add("dashboard-scroll-lock");
    return () => {
      html.classList.remove("dashboard-scroll-lock");
    };
  }, []);

  useEffect(() => {
    if (!planLocked) return;
    if (navKey === "home") return;
    router.replace("/dashboard");
  }, [planLocked, navKey, router]);

  useEffect(() => {
    if (navKey !== "orders" && navKey !== "customers") return;
    let cancelled = false;
    void postNavSeen({ section: navKey })
      .then((res) => {
        if (cancelled) return;
        setNavBadges(res.nav_badges);
        const cached = peekQueryCache<MeShellResponse>(QUERY_KEYS.meShell);
        if (cached) {
          writeQueryCache(QUERY_KEYS.meShell, {
            ...cached,
            nav_badges: res.nav_badges,
          });
        }
      })
      .catch(() => {
        /* non-blocking */
      });
    return () => {
      cancelled = true;
    };
  }, [navKey]);

  const refreshMeShell = async () => {
    markQueryCacheStale(QUERY_KEYS.meShell);
    const next = await fetchMeShell();
    writeQueryCache(QUERY_KEYS.meShell, next);
    setPlan(next.plan);
    setNavBadges(next.nav_badges);
    setMarketSetup(next.market_setup ?? EMPTY_MARKET_SETUP);
    setUserDisplayName(
      formatUserDisplayName(next.first_name, next.last_name),
    );
    return next;
  };

  const onSelectPlan = async (planCode: PlanCode) => {
    setSelectingPlan(true);
    try {
      const nextPlan = await selectBillingPlan({ plan_code: planCode });
      setPlan(nextPlan);
      const cached = peekQueryCache<MeShellResponse>(QUERY_KEYS.meShell);
      if (cached) {
        writeQueryCache(QUERY_KEYS.meShell, { ...cached, plan: nextPlan });
      }
      markQueryCacheStale(QUERY_KEYS.meSettings);
      markQueryCacheStale(QUERY_KEYS.billingSummary);
      await refreshMeShell().catch(() => undefined);
      setForcePlanModal(false);
      setManageOpen(true);
    } catch (error: unknown) {
      const detail =
        error instanceof ApiError ? error.detail : "Failed to select plan";
      showToast(detail, "error");
      throw error instanceof Error ? error : new Error(detail);
    } finally {
      setSelectingPlan(false);
    }
  };

  const onCompleteSetup = async (payload: {
    name: string;
    description: string;
    bot_token: string;
    bot_username: string;
    notify_telegram: string;
  }) => {
    setSubmittingSetup(true);
    try {
      const nextSetup = await completeStoreSetup(payload);
      setMarketSetup(nextSetup);
      const cached = peekQueryCache<MeShellResponse>(QUERY_KEYS.meShell);
      if (cached) {
        writeQueryCache(QUERY_KEYS.meShell, {
          ...cached,
          market_setup: nextSetup,
        });
      }
      markQueryCacheStale(QUERY_KEYS.meSettings);
      markQueryCacheStale(QUERY_KEYS.bot);
      await refreshMeShell().catch(() => undefined);
    } catch (error: unknown) {
      const detail =
        error instanceof ApiError
          ? error.detail
          : copy.marketGate.saveFailed;
      showToast(detail || copy.marketGate.saveFailed, "error");
    } finally {
      setSubmittingSetup(false);
    }
  };

  const resolvedOffset = sidebarOpen ? `${sidebarWidth}px` : "0px";
  const bootOffset = sidebarOpen
    ? "var(--sidebar-boot-width, 240px)"
    : "0px";

  const showChildren =
    (!planLocked || navKey === "home") && !marketLocked;

  return (
    <div className="flex h-dvh overflow-hidden bg-canvas text-ink">
      <PreferenceSync
        locale={pathLocale}
        timezone={userTimezone}
        userLocale={userLocale}
        enabled
      />
      <DashboardRouteWarmup />
      <DashboardSidebar
        copy={copy}
        locale={pathLocale}
        navKeys={navKeys}
        open={sidebarOpen}
        width={sidebarWidth}
        ready={sidebarReady}
        plan={plan}
        navBadges={navBadges}
        planLocked={planLocked || marketLocked}
        userTimezone={userTimezone}
        onManagePlan={
          marketLocked ? undefined : () => setManageOpen(true)
        }
        onWidthChange={setSidebarWidth}
        onClose={() => setSidebarOpen(false)}
      />
      <div
        className="flex h-dvh min-w-0 flex-1 flex-col lg:pl-[var(--sidebar-offset)]"
        suppressHydrationWarning
        style={
          {
            "--sidebar-offset": sidebarReady ? resolvedOffset : bootOffset,
          } as CSSProperties
        }
      >
        <div className="min-h-0 flex-1 overflow-y-auto">
          <DashboardTopbar
            copy={copy}
            locale={pathLocale}
            pageTitle={pageTitle}
            sidebarOpen={sidebarOpen}
            onSidebarToggle={() => setSidebarOpen((prev) => !prev)}
            stores={stores}
            currentStoreId={currentStoreId}
            isPlatformAdmin={isPlatformAdmin}
            userDisplayName={userDisplayName}
          />
          <main className="mx-auto min-w-0 w-full max-w-[1152px] px-4 py-4 sm:px-5 sm:py-5">
            {showChildren ? children : null}
          </main>
        </div>
      </div>

      <PlanGateModal
        plan={plan}
        open={modalOpen}
        blocking={blockingModal}
        locale={pathLocale}
        selecting={selectingPlan}
        successTitle={copy.plan.successTitle}
        successText={copy.plan.successText}
        successContinue={copy.plan.successContinue}
        onSelect={onSelectPlan}
        onClose={() => {
          setForcePlanModal(false);
          setManageOpen(false);
        }}
      />

      <MarketGateModal
        open={marketLocked}
        copy={copy.marketGate}
        initial={marketSetup}
        submitting={submittingSetup}
        onSubmit={onCompleteSetup}
      />
    </div>
  );
}
