"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";

import { DashboardContactFab } from "@/components/dashboard/contact-fab";
import { DashboardRouteSkeleton } from "@/components/dashboard/dashboard-route-skeleton";
import { DashboardPageSkeleton } from "@/components/ui/skeleton";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { PreferenceSync } from "@/components/dashboard/preference-sync";
import { UserTimezoneProvider } from "@/components/dashboard/user-timezone-provider";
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
import { getCustomerEditCopy } from "@/content/dashboard/customer-edit";
import { getNotificationsPanelCopy } from "@/content/dashboard/notifications";
import { getOrderDetailCopy } from "@/content/dashboard/order-detail";
import { getProductCreateCopy } from "@/content/dashboard/product-create";
import { getProductEditCopy } from "@/content/dashboard/product-edit";
import { showToast } from "@/components/toast/toast-provider";
import { ApiError } from "@/lib/api-client";
import { apiErrorMessage } from "@/lib/api-error-message";
import {
  completeStoreSetup,
  createProduct,
  fetchMeShell,
  postNavSeen,
  putPaymentMethod,
  fetchBillingInvoiceStatus,
  selectBillingPlan,
  uploadProductMedia,
} from "@/lib/api-queries";
import { prepareProductCoverFile } from "@/lib/image-square";
import {
  computePlatformQueriesEnabled,
  computeStoreQueriesEnabled,
  isPlanLocked,
  PlatformQueriesEnabledProvider,
  setPlatformDataEnabled,
  setStoreDataEnabled,
  StoreQueriesEnabledProvider,
} from "@/lib/dashboard-gate";
import { DashboardIdentityProvider } from "@/lib/dashboard-identity";
import { PLAN_REQUIRED_EVENT } from "@/lib/dashboard-query-error";
import { filterDashboardNav } from "@/lib/dashboard-permissions";
import {
  DashboardPageTitleProvider,
  useDashboardPageTitleOverride,
} from "@/lib/dashboard-page-title";
import { getLocaleFromPathname, localizePath } from "@/lib/locale";
import {
  DASHBOARD_DESKTOP_MQ,
  SIDEBAR_DEFAULT_WIDTH,
  getClientSidebarWidth,
  isDashboardDesktopViewport,
  markSidebarBootReady,
  persistSidebarOpen,
  persistSidebarWidth,
  readStoredSidebarOpen,
} from "@/lib/sidebar";
import {
  QUERY_KEYS,
  markQueryCacheStale,
  isQueryCacheFresh,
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
  bot_running: false,
  has_payment_method: false,
  payment_method: null,
  notify_telegram: "",
  notify_telegram_id: null,
  delivery: { free: true, price: "0" },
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

const ME_SHELL_STALE_MS = 45_000;

function readCachedMeShell(): MeShellResponse | undefined {
  if (typeof window === "undefined") return undefined;
  return peekQueryCache<MeShellResponse>(QUERY_KEYS.meShell);
}

function applyMeShellToState(
  me: MeShellResponse,
  setters: {
    setIsPlatformAdmin: (v: boolean) => void;
    setPlan: (v: MePlan | null) => void;
    setNavBadges: (v: NavBadges) => void;
    setMarketSetup: (v: MarketSetup) => void;
    setUserDisplayName: (v: string) => void;
    setPermissions: (v: readonly string[] | null) => void;
    setStoreItems: (v: readonly MeStoreSummary[]) => void;
    setActiveStoreId: (v: number | null) => void;
    setIdentityReady: (v: boolean) => void;
  },
): void {
  setters.setIsPlatformAdmin(Boolean(me.is_platform_admin));
  setters.setPlan(me.plan ?? null);
  setters.setNavBadges(me.nav_badges);
  setters.setMarketSetup(me.market_setup ?? EMPTY_MARKET_SETUP);
  setters.setUserDisplayName(
    formatUserDisplayName(me.first_name, me.last_name),
  );
  setters.setPermissions(me.permissions ?? null);
  setters.setStoreItems(me.stores ?? []);
  setters.setActiveStoreId(me.current_store?.id ?? null);
  setters.setIdentityReady(true);
}

type DashboardShellProps = {
  copy: DashboardCopy;
  locale: Locale;
  /** False when RSC /api/me failed — client will bootstrap before store/platform APIs run. */
  meShellLoaded?: boolean;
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
  const productsBase = localizePath("/dashboard/products", locale);
  if (
    pathname.startsWith(`${productsBase}/`) &&
    !pathMatches(pathname, localizePath("/dashboard/products/new", locale))
  ) {
    const productId = pathname.slice(productsBase.length + 1).split("/")[0];
    const productCopy = getProductEditCopy(locale);
    if (productId && /^\d+$/.test(productId)) {
      return productCopy.titleWithId.replace("{id}", productId);
    }
    return productCopy.title;
  }
  if (pathMatches(pathname, localizePath("/dashboard/categories/new", locale))) {
    return getCategoryCreateCopy(locale).title;
  }
  const categoriesBase = localizePath("/dashboard/categories", locale);
  if (
    pathname.startsWith(`${categoriesBase}/`) &&
    !pathMatches(pathname, localizePath("/dashboard/categories/new", locale))
  ) {
    const categoryId = pathname.slice(categoriesBase.length + 1).split("/")[0];
    const categoryCopy = getCategoryEditCopy(locale);
    if (categoryId && /^\d+$/.test(categoryId)) {
      return categoryCopy.titleWithId.replace("{id}", categoryId);
    }
    return categoryCopy.title;
  }
  const customersBase = localizePath("/dashboard/customers", locale);
  if (pathname.startsWith(`${customersBase}/`)) {
    const customerId = pathname.slice(customersBase.length + 1).split("/")[0];
    const customerCopy = getCustomerEditCopy(locale);
    if (customerId && /^\d+$/.test(customerId)) {
      return customerCopy.titleWithId.replace("{id}", customerId);
    }
    return customerCopy.title;
  }
  const ordersBase = localizePath("/dashboard/orders", locale);
  if (pathname.startsWith(`${ordersBase}/`)) {
    return getOrderDetailCopy(locale).title;
  }
  if (pathMatches(pathname, localizePath("/dashboard/notifications", locale))) {
    return getNotificationsPanelCopy(locale).title;
  }
  return copy.pageTitles[navKey];
}

export function DashboardShell(props: DashboardShellProps) {
  return (
    <DashboardPageTitleProvider>
      <DashboardShellInner {...props} />
    </DashboardPageTitleProvider>
  );
}

function DashboardShellInner({
  copy,
  locale,
  meShellLoaded = true,
  permissions: permissionsProp = null,
  isPlatformAdmin: isPlatformAdminProp = false,
  stores: storesProp = [],
  currentStoreId: currentStoreIdProp = null,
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
  const bootMeShell = readCachedMeShell();
  const shellFromSession = Boolean(bootMeShell);
  // Desktop open/width: boot script + storage before paint; mobile drawer stays closed.
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    return isDashboardDesktopViewport() ? readStoredSidebarOpen() : false;
  });
  const [sidebarWidth, setSidebarWidth] = useState(() =>
    typeof window === "undefined" ? SIDEBAR_DEFAULT_WIDTH : getClientSidebarWidth(),
  );
  const [sidebarReady, setSidebarReady] = useState(
    () => typeof window !== "undefined",
  );
  const [plan, setPlan] = useState<MePlan | null>(planProp);
  const [navBadges, setNavBadges] = useState<NavBadges>(navBadgesProp);
  const [marketSetup, setMarketSetup] = useState<MarketSetup>(
    marketSetupProp ?? EMPTY_MARKET_SETUP,
  );
  const [manageOpen, setManageOpen] = useState(false);
  const [forcePlanModal, setForcePlanModal] = useState(false);
  /** Keep plan modal open on success until dismiss — then market gate may open. */
  const [holdPlanSuccess, setHoldPlanSuccess] = useState(false);
  /** Keep market gate open for first-product / success after setup in this session. */
  const [holdMarketFirstProduct, setHoldMarketFirstProduct] = useState(false);
  const [selectingPlan, setSelectingPlan] = useState(false);
  const [submittingSetup, setSubmittingSetup] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [publishingFirstProduct, setPublishingFirstProduct] = useState(false);
  const [userDisplayName, setUserDisplayName] = useState(() =>
    formatUserDisplayName(userFirstName, userLastName),
  );
  const [permissions, setPermissions] = useState<readonly string[] | null>(
    () => permissionsProp ?? readCachedMeShell()?.permissions ?? null,
  );
  const [storeItems, setStoreItems] = useState<readonly MeStoreSummary[]>([
    ...storesProp,
  ]);
  const [activeStoreId, setActiveStoreId] = useState<number | null>(
    currentStoreIdProp,
  );
  const [identityReady, setIdentityReady] = useState(() => meShellLoaded);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(() =>
    isPlatformAdminProp
      ? true
      : Boolean(readCachedMeShell()?.is_platform_admin),
  );

  const meSetters = useMemo(
    () => ({
      setIsPlatformAdmin,
      setPlan,
      setNavBadges,
      setMarketSetup,
      setUserDisplayName,
      setPermissions,
      setStoreItems,
      setActiveStoreId,
      setIdentityReady,
    }),
    [],
  );

  useEffect(() => {
    setIsPlatformAdmin(isPlatformAdminProp);
  }, [isPlatformAdminProp]);

  useLayoutEffect(() => {
    if (meShellLoaded) {
      setIdentityReady(true);
      return;
    }
    const cached = peekQueryCache<MeShellResponse>(QUERY_KEYS.meShell);
    if (cached) applyMeShellToState(cached, meSetters);
  }, [meShellLoaded, meSetters]);

  useEffect(() => {
    if (meShellLoaded) {
      setIdentityReady(true);
      setPermissions(permissionsProp);
      setStoreItems([...storesProp]);
      setActiveStoreId(currentStoreIdProp);
      return;
    }
    const cached = peekQueryCache<MeShellResponse>(QUERY_KEYS.meShell);
    if (cached) applyMeShellToState(cached, meSetters);
    if (cached && isQueryCacheFresh(QUERY_KEYS.meShell, ME_SHELL_STALE_MS)) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const next = await fetchMeShell();
        if (cancelled) return;
        writeQueryCache(QUERY_KEYS.meShell, next);
        applyMeShellToState(next, meSetters);
      } catch {
        if (cancelled) return;
        const fallback = peekQueryCache<MeShellResponse>(QUERY_KEYS.meShell);
        if (fallback) applyMeShellToState(fallback, meSetters);
        else setIdentityReady(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    currentStoreIdProp,
    meSetters,
    meShellLoaded,
    permissionsProp,
    storesProp,
  ]);

  useLayoutEffect(() => {
    const width = getClientSidebarWidth();
    setSidebarWidth(width);
    persistSidebarWidth(width);
    const desktop = isDashboardDesktopViewport();
    setSidebarOpen(desktop ? readStoredSidebarOpen() : false);
    setSidebarReady(true);
    markSidebarBootReady();

    const mq = window.matchMedia(DASHBOARD_DESKTOP_MQ);
    const onViewportChange = () => {
      if (mq.matches) {
        setSidebarOpen(readStoredSidebarOpen());
      } else {
        setSidebarOpen(false);
      }
    };
    mq.addEventListener("change", onViewportChange);
    return () => mq.removeEventListener("change", onViewportChange);
  }, []);

  const setSidebarOpenSafe = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      setSidebarOpen((prev) => {
        const value = typeof next === "function" ? next(prev) : next;
        if (isDashboardDesktopViewport()) {
          persistSidebarOpen(value);
          document.documentElement.dataset.sidebarOpen = value ? "1" : "0";
          document.documentElement.style.setProperty(
            "--sidebar-boot-offset",
            value ? `${sidebarWidth}px` : "0px",
          );
        }
        return value;
      });
    },
    [sidebarWidth],
  );

  useEffect(() => {
    if (!meShellLoaded) return;
    setPlan(planProp);
    if (planProp?.status === "active") setForcePlanModal(false);
  }, [meShellLoaded, planProp]);

  useEffect(() => {
    if (!meShellLoaded) return;
    setNavBadges(navBadgesProp);
  }, [meShellLoaded, navBadgesProp]);

  useEffect(() => {
    if (!meShellLoaded) return;
    setMarketSetup(marketSetupProp ?? EMPTY_MARKET_SETUP);
  }, [meShellLoaded, marketSetupProp]);

  useEffect(() => {
    if (!meShellLoaded) return;
    setUserDisplayName(formatUserDisplayName(userFirstName, userLastName));
  }, [meShellLoaded, userFirstName, userLastName]);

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
  const shellHydrated = meShellLoaded || shellFromSession || identityReady;
  const effectivePlan = plan ?? bootMeShell?.plan ?? null;
  const effectiveMarketSetup = marketSetup ?? bootMeShell?.market_setup ?? EMPTY_MARKET_SETUP;
  const effectivePermissions =
    permissions ?? bootMeShell?.permissions ?? null;
  const effectiveAdminFlag =
    isPlatformAdmin || Boolean(bootMeShell?.is_platform_admin);
  const effectivePlatformAdmin = shellHydrated && effectiveAdminFlag;

  const navKeys = useMemo(
    () =>
      filterDashboardNav(DASHBOARD_NAV_ORDER, effectivePermissions, {
        isPlatformAdmin: effectiveAdminFlag,
        identityReady: shellHydrated,
      }),
    [
      effectiveAdminFlag,
      effectivePermissions,
      shellHydrated,
    ],
  );
  const navKey = useMemo(
    () => resolveNavKey(pathname, pathLocale),
    [pathname, pathLocale],
  );
  const titleOverride = useDashboardPageTitleOverride();
  const pageTitle = useMemo(
    () =>
      titleOverride ??
      resolvePageTitle(pathname, pathLocale, navKey, copy),
    [titleOverride, pathname, pathLocale, navKey, copy],
  );
  const planLocked =
    !effectivePlatformAdmin &&
    (isPlanLocked(effectivePlan) || forcePlanModal);
  const planModalOpen =
    !effectivePlatformAdmin &&
    (planLocked || manageOpen || holdPlanSuccess);
  const marketSetupRequired =
    !effectivePlatformAdmin &&
    !planLocked &&
    !holdPlanSuccess &&
    effectiveMarketSetup.required;
  const marketModalOpen =
    marketSetupRequired ||
    (!planLocked && !holdPlanSuccess && holdMarketFirstProduct);
  const marketLocked = marketSetupRequired;
  const blockingModal = planLocked && !holdPlanSuccess;
  const platformQueriesEnabled =
    shellHydrated &&
    computePlatformQueriesEnabled(effectivePlatformAdmin);
  const storeQueriesEnabled =
    shellHydrated &&
    computeStoreQueriesEnabled(
      effectivePlan,
      forcePlanModal,
      effectiveMarketSetup,
      effectivePlatformAdmin,
    );

  useLayoutEffect(() => {
    setStoreDataEnabled(storeQueriesEnabled);
    setPlatformDataEnabled(platformQueriesEnabled);
    return () => {
      setStoreDataEnabled(false);
      setPlatformDataEnabled(false);
    };
  }, [platformQueriesEnabled, storeQueriesEnabled]);

  useLayoutEffect(() => {
    /* Keep class in sync for soft-nav; first paint is locked by root head boot script. */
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
    if (!storeQueriesEnabled) return;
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
  }, [navKey, storeQueriesEnabled]);

  const refreshMeShell = async () => {
    markQueryCacheStale(QUERY_KEYS.meShell);
    const next = await fetchMeShell();
    writeQueryCache(QUERY_KEYS.meShell, next);
    setIsPlatformAdmin(next.is_platform_admin);
    // Keep prior active plan if shell briefly omits it (cache race / partial payload).
    setPlan((prev) => {
      if (next.plan) return next.plan;
      if (prev?.status === "active") return prev;
      return next.plan;
    });
    setNavBadges(next.nav_badges);
    setMarketSetup(next.market_setup ?? EMPTY_MARKET_SETUP);
    setUserDisplayName(
      formatUserDisplayName(next.first_name, next.last_name),
    );
    setIdentityReady(true);
    return next;
  };

  const applyPlan = (nextPlan: MePlan) => {
    setPlan(nextPlan);
    const cached = peekQueryCache<MeShellResponse>(QUERY_KEYS.meShell);
    if (cached) {
      writeQueryCache(QUERY_KEYS.meShell, { ...cached, plan: nextPlan });
    }
    markQueryCacheStale(QUERY_KEYS.meSettings);
    markQueryCacheStale(QUERY_KEYS.billingSummary);
  };

  const onSelectPlan = async (
    planCode: PlanCode,
    opts?: { method?: "click" | "payme" },
  ) => {
    setSelectingPlan(true);
    try {
      const result = await selectBillingPlan({
        plan_code: planCode,
        method: opts?.method,
      });
      applyPlan(result.plan);
      // Free plans finish here; paid plans keep the modal open until onWaitPaid.
      if (!result.pay_url) {
        setHoldPlanSuccess(true);
        setForcePlanModal(false);
        setManageOpen(false);
        await refreshMeShell().catch(() => undefined);
      }
      return result;
    } catch (error: unknown) {
      const detail = apiErrorMessage(error, copy.errors.generic);
      showToast(detail, "error");
      throw error instanceof Error ? error : new Error(detail);
    } finally {
      setSelectingPlan(false);
    }
  };

  const onWaitPaid = async (invoiceId: number) => {
    const started = Date.now();
    while (Date.now() - started < 5 * 60 * 1000) {
      try {
        const status = await fetchBillingInvoiceStatus(invoiceId);
        if (status.paid) {
          applyPlan(status.plan);
          setHoldPlanSuccess(true);
          setForcePlanModal(false);
          setManageOpen(false);
          await refreshMeShell().catch(() => undefined);
          return;
        }
      } catch {
        /* keep polling */
      }
      await new Promise((r) => setTimeout(r, 2500));
    }
    throw new Error(copy.errors.generic);
  };

  const onClosePlanModal = () => {
    setForcePlanModal(false);
    setManageOpen(false);
    setHoldPlanSuccess(false);
  };

  const onContinueSetup = async (payload: {
    name: string;
    description: string;
    bot_token: string;
    bot_username: string;
  }) => {
    setSubmittingSetup(true);
    try {
      const nextSetup = await completeStoreSetup(payload);
      // required stays true until card is saved — no first-product hold yet.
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
      // Token may already be persisted while bot_running is still false —
      // refresh so the form can treat the token as optional on retry.
      await refreshMeShell().catch(() => undefined);
      if (
        error instanceof ApiError &&
        (error.code === "TELEGRAM_GET_ME_FAILED" ||
          error.code === "BOT_START_FAILED" ||
          error.code === "BOT_TOKEN_ALREADY_IN_USE")
      ) {
        throw error;
      }
      const detail = apiErrorMessage(error, copy.marketGate.saveFailed, {
        TELEGRAM_GET_ME_FAILED: copy.marketGate.botTokenInvalid,
        BOT_START_FAILED: copy.marketGate.botStartFailed,
        BOT_TOKEN_ALREADY_IN_USE: copy.marketGate.botTokenInUse,
        NOT_FOUND: copy.marketGate.botTokenInvalid,
        VALIDATION_ERROR: copy.marketGate.validation.botTokenRequired,
      });
      showToast(detail, "error");
      // Must reject so market-gate stays on form (does not advance to payment).
      throw error instanceof Error ? error : new Error(detail);
    } finally {
      setSubmittingSetup(false);
    }
  };

  const onSavePayment = async (payload: {
    card_number: string;
    holder_first_name: string;
    holder_last_name: string;
  }): Promise<MarketSetup> => {
    setSavingPayment(true);
    try {
      const result = await putPaymentMethod(payload);
      const nextSetup = result.market_setup;
      if (!nextSetup.required) {
        setHoldMarketFirstProduct(true);
      }
      setMarketSetup(nextSetup);
      const cached = peekQueryCache<MeShellResponse>(QUERY_KEYS.meShell);
      if (cached) {
        writeQueryCache(QUERY_KEYS.meShell, {
          ...cached,
          market_setup: nextSetup,
        });
      }
      markQueryCacheStale(QUERY_KEYS.meSettings);
      await refreshMeShell().catch(() => undefined);
      return nextSetup;
    } catch (error: unknown) {
      const detail = apiErrorMessage(
        error,
        copy.marketGate.paymentSaveFailed,
      );
      showToast(detail, "error");
      throw error instanceof Error ? error : new Error(detail);
    } finally {
      setSavingPayment(false);
    }
  };

  const onPublishFirstProduct = async (payload: {
    name: string;
    price: string;
    photo: File | null;
  }) => {
    setPublishingFirstProduct(true);
    try {
      let coverMediaId: string | null = null;
      if (payload.photo) {
        const prepared = await prepareProductCoverFile(payload.photo);
        const media = await uploadProductMedia(prepared);
        coverMediaId = media.id;
      }
      await createProduct({
        name: payload.name,
        sku: "",
        price: payload.price,
        // stock <= 0 forces out_of_stock on the backend — publish in stock.
        stock: 1,
        status: "active",
        tone: null,
        cover_media_id: coverMediaId,
      });
      markQueryCacheStale(QUERY_KEYS.products);
    } catch (error: unknown) {
      const detail = apiErrorMessage(error, copy.marketGate.saveFailed);
      showToast(detail, "error");
      throw error instanceof Error ? error : new Error(detail);
    } finally {
      setPublishingFirstProduct(false);
    }
  };

  const onCloseMarketModal = () => {
    setHoldMarketFirstProduct(false);
  };

  const resolvedOffset = sidebarOpen ? `${sidebarWidth}px` : "0px";
  // Boot script sets --sidebar-boot-offset before paint (open width or 0).
  const bootOffset = "var(--sidebar-boot-offset, 0px)";

  // Home stays mounted behind plan/market gates (zeroed overview illusion).
  const showChildren =
    navKey === "home" || (!planLocked && !marketLocked);

  return (
    <UserTimezoneProvider profileTimezone={userTimezone}>
    <DashboardIdentityProvider isPlatformAdmin={effectivePlatformAdmin}>
      <PlatformQueriesEnabledProvider value={platformQueriesEnabled}>
        <StoreQueriesEnabledProvider value={storeQueriesEnabled}>
      <div className="flex h-dvh min-w-[380px] overflow-hidden bg-canvas text-ink">
        <PreferenceSync
          locale={pathLocale}
          timezone={userTimezone}
          userLocale={userLocale}
          enabled
        />
        <DashboardRouteWarmup
          enabled={storeQueriesEnabled || platformQueriesEnabled}
        />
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
            effectivePlatformAdmin || marketLocked
              ? undefined
              : () => setManageOpen(true)
          }
          isPlatformAdmin={effectivePlatformAdmin}
          onWidthChange={setSidebarWidth}
          onClose={() => setSidebarOpenSafe(false)}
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
          <div className="min-h-0 min-w-0 flex-1 overflow-x-clip overflow-y-auto">
            <DashboardTopbar
              copy={copy}
              locale={pathLocale}
              pageTitle={pageTitle}
              sidebarOpen={sidebarOpen}
              onSidebarToggle={() => setSidebarOpenSafe((prev) => !prev)}
              stores={storeItems}
              currentStoreId={activeStoreId}
              isPlatformAdmin={effectivePlatformAdmin}
              userDisplayName={userDisplayName}
            />
            <main
              className="mx-auto min-w-0 w-full max-w-[1152px] px-4 py-4 sm:px-5 sm:py-5"
              suppressHydrationWarning
            >
              {!shellHydrated ? (
                <DashboardPageSkeleton label="Loading dashboard" />
              ) : !showChildren ? (
                <DashboardRouteSkeleton pathname={pathname || "/"} />
              ) : children ? (
                children
              ) : (
                <DashboardRouteSkeleton pathname={pathname || "/"} />
              )}
            </main>
          </div>
        </div>

        {!effectivePlatformAdmin ? (
        <PlanGateModal
          plan={plan}
          open={planModalOpen}
          blocking={blockingModal}
          locale={pathLocale}
          selecting={selectingPlan}
          successTitle={copy.plan.successTitle}
          successText={copy.plan.successText}
          successContinue={copy.plan.successContinue}
          paymentTitle={copy.plan.paymentTitle}
          paymentContinue={copy.plan.paymentContinue}
          paymentClick={copy.plan.paymentClick}
          paymentPayme={copy.plan.paymentPayme}
          onSelect={onSelectPlan}
          onWaitPaid={onWaitPaid}
          onClose={onClosePlanModal}
        />
        ) : null}

        {!effectivePlatformAdmin ? (
        <MarketGateModal
          open={marketModalOpen}
          blocking={marketSetup.required}
          copy={copy.marketGate}
          initial={marketSetup}
          botUsername={marketSetup.bot_username}
          submitting={submittingSetup}
          savingPayment={savingPayment}
          publishing={publishingFirstProduct}
          onContinueSetup={onContinueSetup}
          onSavePayment={onSavePayment}
          onPublishProduct={onPublishFirstProduct}
          onClose={onCloseMarketModal}
        />
        ) : null}

        {pathMatches(pathname, localizePath("/dashboard", pathLocale)) ? (
          <DashboardContactFab label={copy.header.contactSupport} />
        ) : null}
      </div>
        </StoreQueriesEnabledProvider>
      </PlatformQueriesEnabledProvider>
    </DashboardIdentityProvider>
    </UserTimezoneProvider>
  );
}
