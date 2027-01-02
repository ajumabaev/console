"use client";

import { LayoutDashboard, PanelLeft, Settings, ShoppingBag, Users, X } from "lucide-react";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

import { Logo } from "@/components/brand/logo";
import { UserTimezoneProvider } from "@/components/dashboard/user-timezone-provider";
import {
  DashboardPageTitleProvider,
  useDashboardHeaderActions,
  useDashboardPageTitleOverride,
} from "@/lib/dashboard-page-title";
import { AccountMenu } from "@/components/dashboard/account-menu";
import { ProfileAvatar } from "@/components/dashboard/profile-avatar";
import { LocalizedLink, useLocalizedRouter } from "@/components/ui/localized-link";
import { getAccountMenuCopy } from "@/content/dashboard/account-menu";
import { getOpsCopy } from "@/content/ops";
import { apiFetch } from "@/lib/api-client";
import { fetchOpsBots, fetchOpsSettings, fetchOpsStats, OPS_BOTS_KEY, OPS_SETTINGS_KEY } from "@/lib/ops-api";
import { OpsEventsLiveProvider, useOpsEvents } from "@/lib/hooks/use-ops-events";
import { refreshOpsListIfStale, warmOpsList, type OpsListSection } from "@/lib/ops-live";
import { fetchQueryCache, isQueryCacheFresh } from "@/lib/query-cache";
import { AUTH_SESSION_COOKIE, parseAuthSession } from "@/lib/auth-session";
import { cn } from "@/lib/cn";
import { useDashboardLayer } from "@/lib/dashboard-layer";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { getLocaleFromPathname, DEFAULT_LOCALE, localizePath } from "@/lib/locale";
import {
  DASHBOARD_DESKTOP_MQ,
  SIDEBAR_DEFAULT_WIDTH,
  SIDEBAR_ICON_WIDTH,
  SIDEBAR_MAX_WIDTH,
  clampSidebarWidth,
  getClientSidebarWidth,
  isDashboardDesktopViewport,
  isSidebarIconMode,
  markSidebarBootReady,
  persistSidebarOpen,
  persistSidebarWidth,
  readStoredSidebarOpen,
} from "@/lib/sidebar";
import type { MeShellResponse, OpsRole } from "@/types/api";
import type { OpsProject } from "@/types/ops";

const PROJECT_ACTIVE: Record<"starpay" | "bitz", string> = {
  starpay: "bg-[#f9a42f] text-white dark:text-[#080808]",
  bitz: "bg-[#5a77f3] text-white",
};

export const OPS_PROJECT_KEY = "console-ops-project";

const OpsChromeContext = createContext<{
  setTitle: (value: string | null) => void;
  setActions: (value: ReactNode | null) => void;
} | null>(null);

export function useOpsAccountFrozen(): boolean {
  const me = useCachedQuery(
    "ops-me:v2",
    () => apiFetch<MeShellResponse>("/api/me?view=shell"),
    { bypassStoreGate: true, staleMs: 15_000 },
  );
  return me.data?.account_status === "frozen";
}

/** null while stats are still loading. True means the clients section must stay hidden. */
export function useOpsClientsHidden(): boolean | null {
  const pathname = usePathname() || "/";
  const scope = readOpsProject(pathname);
  const project: OpsProject = scope === "bitz" || scope === "starpay" ? scope : "starpay";
  const stats = useCachedQuery(
    `ops-stats:v3:${project}`,
    () => fetchOpsStats(project),
    { bypassStoreGate: true, staleMs: 15_000 },
  );
  if (!stats.data) return null;
  return stats.data.clients_hidden === true;
}

export function useOpsChrome() {
  const value = useContext(OpsChromeContext);
  if (!value) {
    return {
      setTitle: (_value: string | null) => undefined,
      setActions: (_value: ReactNode | null) => undefined,
    };
  }
  return value;
}

function isOpsDetailPath(pathname: string): boolean {
  return /\/(?:orders|customers)\/[^/]+\/?$/.test(pathname);
}

export function readOpsProject(pathname: string): OpsProject | "all" | null {
  const parts = pathname.split("/").filter(Boolean);
  const root = parts[1];
  if (root === "all") return "all";
  if (root === "p" && (parts[2] === "starpay" || parts[2] === "bitz")) return parts[2];
  return null;
}

function readSessionUid(): string {
  if (typeof document === "undefined") return "";
  const prefix = `${AUTH_SESSION_COOKIE}=`;
  const part = document.cookie.split("; ").find((item) => item.startsWith(prefix));
  return parseAuthSession(part?.slice(prefix.length))?.uid ?? "";
}

function projectStorageKey(): string {
  const uid = readSessionUid();
  return uid ? `${OPS_PROJECT_KEY}:${uid}` : OPS_PROJECT_KEY;
}

/** Saved switcher choice for this staff member. Missing choice is StarPay. */
export function readSavedProject(): OpsProject {
  if (typeof window === "undefined") return "starpay";
  const key = projectStorageKey();
  let saved = window.localStorage.getItem(key);
  const uid = readSessionUid();
  if (saved !== "bitz" && saved !== "starpay" && uid) {
    const legacy = window.localStorage.getItem(OPS_PROJECT_KEY);
    if (legacy === "bitz" || legacy === "starpay") {
      window.localStorage.setItem(key, legacy);
      window.localStorage.removeItem(OPS_PROJECT_KEY);
      saved = legacy;
    }
  }
  return "starpay";
}

export function writeSavedProject(project: OpsProject): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(projectStorageKey(), project);
  if (readSessionUid()) window.localStorage.removeItem(OPS_PROJECT_KEY);
}

function OpsDashboardBridge({
  setTitle,
  setActions,
}: {
  setTitle: (value: string | null) => void;
  setActions: (value: ReactNode | null) => void;
}) {
  const title = useDashboardPageTitleOverride();
  const actions = useDashboardHeaderActions();
  useEffect(() => {
    setTitle(title);
    setActions(actions);
  }, [actions, setActions, setTitle, title]);
  return null;
}

export function OpsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  const locale = getLocaleFromPathname(pathname) ?? DEFAULT_LOCALE;
  const copy = getOpsCopy(locale);
  const accountCopy = useMemo(() => getAccountMenuCopy(locale), [locale]);
  const scope = readOpsProject(pathname);
  const projectLocked = isOpsDetailPath(pathname) || pathname.includes("/settings");
  const router = useLocalizedRouter();
  const me = useCachedQuery(
    "ops-me:v2",
    () => apiFetch<MeShellResponse>("/api/me?view=shell"),
    { bypassStoreGate: true, staleMs: 15_000 },
  );
  const role: OpsRole = me.data?.ops_role ?? "";
  const accountFrozen = me.data?.account_status === "frozen";
  const eventsLive = useOpsEvents(role === "owner" || role === "starpay");
  const showSwitcher = role === "owner";
  const [fallback, setFallback] = useState<OpsProject>("starpay");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR_DEFAULT_WIDTH);
  const [sidebarReady, setSidebarReady] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [detailTitle, setDetailTitle] = useState<string | null>(null);
  const [detailActions, setDetailActions] = useState<ReactNode | null>(null);
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);
  const accountOpenRef = useRef(false);
  accountOpenRef.current = accountOpen;
  const chrome = useMemo(
    () => ({ setTitle: setDetailTitle, setActions: setDetailActions }),
    [],
  );

  useEffect(() => {
    if (!sidebarOpen) setAccountOpen(false);
  }, [sidebarOpen]);

  const displayName = useMemo(() => {
    const named = [me.data?.first_name, me.data?.last_name]
      .map((part) => (part ?? "").trim())
      .filter(Boolean)
      .join(" ");
    return named || accountCopy.fallbackName;
  }, [accountCopy.fallbackName, me.data]);

  useEffect(() => {
    setFallback(readSavedProject());
  }, [scope]);

  useEffect(() => {
    if (role !== "owner" && role !== "starpay") return;
    if (!isQueryCacheFresh(OPS_SETTINGS_KEY, 120_000)) {
      void fetchQueryCache(OPS_SETTINGS_KEY, fetchOpsSettings).catch(() => undefined);
    }
    if (role !== "owner") return;
    if (!isQueryCacheFresh(OPS_BOTS_KEY, 10 * 60_000)) {
      void fetchQueryCache(OPS_BOTS_KEY, async () => (await fetchOpsBots()).bots).catch(() => undefined);
    }
  }, [role]);

  useEffect(() => {
    if (!me.data || !scope) return;
    if (scope === "bitz") {
      router.replace(pathname.replace("/p/bitz", "/p/starpay"));
      return;
    }
    if (role === "starpay" && scope !== "starpay") {
      router.replace("/p/starpay");
    }
  }, [me.data, pathname, role, scope, router]);

  useLayoutEffect(() => {
    const html = document.documentElement;
    html.classList.add("dashboard-scroll-lock");
    return () => {
      html.classList.remove("dashboard-scroll-lock");
    };
  }, []);

  useLayoutEffect(() => {
    const width = getClientSidebarWidth();
    setSidebarWidth(width);
    persistSidebarWidth(width);
    const desktop = isDashboardDesktopViewport();
    setIsDesktop(desktop);
    setSidebarOpen(desktop ? readStoredSidebarOpen() : false);
    setSidebarReady(true);
    markSidebarBootReady();

    const mq = window.matchMedia(DASHBOARD_DESKTOP_MQ);
    const onViewportChange = () => {
      const nextDesktop = mq.matches;
      setIsDesktop(nextDesktop);
      setSidebarOpen(nextDesktop ? readStoredSidebarOpen() : false);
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

  const closeMobile = useCallback(() => {
    // The profile sheet claims the overlay layer. That must not fold the drawer,
    // or the drawer cleanup immediately closes the sheet.
    if (accountOpenRef.current) return;
    if (!isDashboardDesktopViewport()) setSidebarOpen(false);
  }, []);

  useDashboardLayer(sidebarOpen && !isDesktop && !accountOpen, closeMobile, {
    id: "ops-sidebar",
  });

  const iconMode = sidebarReady && isDesktop && isSidebarIconMode(sidebarWidth);

  const commitWidth = useCallback((next: number) => {
    const clamped = clampSidebarWidth(next);
    setSidebarWidth(clamped);
    persistSidebarWidth(clamped);
    document.documentElement.dataset.sidebarWidth = String(clamped);
    document.documentElement.style.setProperty("--sidebar-boot-width", `${clamped}px`);
    if (sidebarOpen && isDashboardDesktopViewport()) {
      document.documentElement.style.setProperty("--sidebar-boot-offset", `${clamped}px`);
    }
  }, [sidebarOpen]);

  const onResizePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      event.preventDefault();
      dragRef.current = { startX: event.clientX, startWidth: sidebarWidth };
      setDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [sidebarWidth],
  );

  const onResizePointerMove = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const delta = event.clientX - dragRef.current.startX;
    setSidebarWidth(clampSidebarWidth(dragRef.current.startWidth + delta));
  }, []);

  const endResize = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!dragRef.current) return;
      const delta = event.clientX - dragRef.current.startX;
      const next = clampSidebarWidth(dragRef.current.startWidth + delta);
      dragRef.current = null;
      setDragging(false);
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      commitWidth(next);
    },
    [commitWidth],
  );

  const onResizeKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const step = event.shiftKey ? 24 : 8;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        commitWidth(sidebarWidth - step);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        commitWidth(sidebarWidth + step);
      } else if (event.key === "Home") {
        event.preventDefault();
        commitWidth(SIDEBAR_ICON_WIDTH);
      } else if (event.key === "End") {
        event.preventDefault();
        commitWidth(SIDEBAR_MAX_WIDTH);
      }
    },
    [commitWidth, sidebarWidth],
  );

  useEffect(() => {
    if (!dragging) return;
    const previousCursor = document.body.style.cursor;
    const previousUserSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    return () => {
      document.body.style.cursor = previousCursor;
      document.body.style.userSelect = previousUserSelect;
    };
  }, [dragging]);

  const clientsHidden = useOpsClientsHidden();
  const projectForLists: OpsProject = scope === "bitz" || scope === "starpay" ? scope : fallback;
  const homeHref = scope === "starpay" || scope === "bitz" ? `/p/${scope}` : "/all";
  const ordersHref = `/p/${projectForLists}/orders`;
  const customersHref = `/p/${projectForLists}/customers`;
  const settingsHref = `/p/${projectForLists}/settings`;
  const canWarmLists =
    (role === "owner" || role === "starpay") && scope !== null && projectForLists === "starpay";

  useEffect(() => {
    if (!canWarmLists) return;
    let cancelled = false;
    let timer: number | undefined;
    const visible = () => document.visibilityState === "visible";

    const warm = async () => {
      timer = undefined;
      if (cancelled) return;
      if (!visible()) {
        document.addEventListener("visibilitychange", onVisible);
        return;
      }
      await warmOpsList("orders", "starpay");
      if (cancelled || clientsHidden !== false) return;
      if (!visible()) {
        document.addEventListener("visibilitychange", onVisible);
        return;
      }
      await warmOpsList("customers", "starpay");
    };

    const start = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(() => void warm(), 1_500);
    };

    function onVisible() {
      if (!visible()) return;
      document.removeEventListener("visibilitychange", onVisible);
      start();
    }

    start();
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [canWarmLists, clientsHidden]);

  const warmOnIntent = (section: OpsListSection) => {
    if (!canWarmLists || document.visibilityState !== "visible") return;
    if (pathname.replace(/\/$/, "").endsWith(`/${section}`)) return;
    refreshOpsListIfStale(section, "starpay");
  };

  const choose = (next: OpsProject) => {
    writeSavedProject(next);
    const section = pathname.includes("/customers")
      ? "customers"
      : pathname.includes("/orders")
        ? "orders"
        : pathname.includes("/settings")
          ? "settings"
          : "";
    router.push(section ? `/p/${next}/${section}` : `/p/${next}`);
  };

  const onOrders = pathname.includes("/orders");
  const onCustomers = pathname.includes("/customers");
  const onSettings = pathname.includes("/settings");
  const pageTitle = onCustomers
    ? copy.customers.title
    : onOrders
      ? copy.orders.title
      : onSettings
        ? copy.nav.settings
        : copy.nav.home;

  const item = (href: string, label: string, icon: ReactNode, active: boolean, section?: OpsListSection) => (
    <LocalizedLink
      href={href}
      prefetch={false}
      title={iconMode ? label : undefined}
      onClick={closeMobile}
      onPointerEnter={section ? () => warmOnIntent(section) : undefined}
      onFocus={section ? () => warmOnIntent(section) : undefined}
      className={cn(
        "group relative flex items-center rounded-full text-sm font-medium transition-colors duration-200",
        iconMode ? "h-10 w-10 shrink-0 justify-center" : "min-h-10 gap-2.5 px-3 py-2",
        active ? "bg-accent text-on-accent" : "text-muted hover:bg-canvas hover:text-ink",
      )}
    >
      <span
        className={cn(
          "inline-flex h-4 w-4 shrink-0",
          active ? "text-on-accent" : "text-muted group-hover:text-ink",
        )}
      >
        {icon}
      </span>
      <span className={cn("min-w-0 flex-1 truncate", iconMode && "sr-only")}>{label}</span>
    </LocalizedLink>
  );

  const resolvedOffset = sidebarOpen ? `${sidebarWidth}px` : "0px";
  const bootOffset = "var(--sidebar-boot-offset, 0px)";

  return (
    <UserTimezoneProvider profileTimezone={me.data?.timezone}>
    <OpsEventsLiveProvider live={eventsLive}>
    <OpsChromeContext.Provider value={chrome}>
    <DashboardPageTitleProvider>
    <OpsDashboardBridge setTitle={setDetailTitle} setActions={setDetailActions} />
    <div className="flex h-dvh min-w-[380px] overflow-hidden bg-canvas text-ink">
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/50 transition-opacity duration-200 lg:hidden",
          sidebarOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={() => setSidebarOpen(false)}
        aria-hidden={!sidebarOpen}
      />
      <aside
        id="ops-sidebar"
        suppressHydrationWarning
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[min(100%,15rem)] flex-col bg-surface lg:w-[var(--sidebar-width)]",
          sidebarReady && !dragging && "transition-[transform,width] duration-200 ease-out",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
        )}
        style={
          {
            "--sidebar-width": sidebarReady
              ? `${sidebarWidth}px`
              : "var(--sidebar-boot-width, 240px)",
          } as CSSProperties
        }
      >
        <div
          className={cn(
            "flex items-center gap-2 py-4",
            iconMode ? "justify-center px-2" : "justify-between px-4",
          )}
        >
          <Logo
            alt="Console"
            href={localizePath(homeHref, locale)}
            size="sm"
            className={cn(iconMode && "gap-0 [&_span]:sr-only")}
            onClick={closeMobile}
          />
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-canvas hover:text-ink lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label={copy.sidebar.close}
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>
        <nav className={cn("flex min-h-0 flex-1 flex-col overflow-y-auto py-2", iconMode ? "px-2" : "px-3")}>
          <ul className={cn("space-y-1", iconMode && "flex flex-col items-center")}>
            <li>{item(homeHref, copy.nav.home, <LayoutDashboard className="h-4 w-4" strokeWidth={1.75} />, !onOrders && !onCustomers && !onSettings)}</li>
            <li>{item(ordersHref, copy.nav.orders, <ShoppingBag className="h-4 w-4" strokeWidth={1.75} />, onOrders, "orders")}</li>
            {clientsHidden === false ? (
              <li>{item(customersHref, copy.nav.customers, <Users className="h-4 w-4" strokeWidth={1.75} />, onCustomers, "customers")}</li>
            ) : null}
            <li>{item(settingsHref, copy.nav.settings, <Settings className="h-4 w-4" strokeWidth={1.75} />, onSettings)}</li>
          </ul>
        </nav>
        <div className={cn("relative shrink-0 pb-3", iconMode ? "px-2" : "px-3")}>
          <button
            id="ops-account-trigger"
            type="button"
            className={cn(
              "flex w-full items-center rounded-full text-left transition-colors hover:bg-canvas",
              iconMode ? "h-10 w-10 justify-center" : "min-h-10 gap-2.5 px-2",
              accountOpen && "bg-canvas",
            )}
            title={iconMode ? displayName : undefined}
            aria-label={displayName}
            aria-expanded={accountOpen}
            aria-haspopup="dialog"
            onClick={() => setAccountOpen((open) => !open)}
          >
            <ProfileAvatar
              src={me.data?.photo_url?.trim() || null}
              className="h-8 w-8"
              iconClassName="h-4 w-4"
            />
            <span className={cn("min-w-0 flex-1 truncate text-sm font-medium text-ink", iconMode && "sr-only")}>
              {displayName}
            </span>
          </button>
          <AccountMenu
            copy={accountCopy}
            locale={locale}
            open={accountOpen}
            displayName={displayName}
            triggerId="ops-account-trigger"
            placement={iconMode ? "beside" : "up"}
            onClose={() => setAccountOpen(false)}
          />
        </div>
        {sidebarReady && sidebarOpen ? (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={copy.sidebar.resize}
            aria-valuemin={SIDEBAR_ICON_WIDTH}
            aria-valuemax={SIDEBAR_MAX_WIDTH}
            aria-valuenow={sidebarWidth}
            tabIndex={0}
            className={cn(
              "absolute inset-y-0 right-0 z-10 hidden w-2 translate-x-1/2 cursor-col-resize touch-none lg:block",
              "after:absolute after:inset-y-0 after:left-1/2 after:w-px after:-translate-x-1/2 after:bg-transparent after:transition-colors",
              "hover:after:bg-accent focus-visible:outline-none focus-visible:after:bg-accent",
              dragging && "after:bg-accent",
            )}
            onPointerDown={onResizePointerDown}
            onPointerMove={onResizePointerMove}
            onPointerUp={endResize}
            onPointerCancel={endResize}
            onKeyDown={onResizeKeyDown}
          />
        ) : null}
      </aside>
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
        <header className="z-30 bg-canvas">
          <div className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:text-ink"
                onClick={() => setSidebarOpenSafe((prev) => !prev)}
                aria-label={sidebarOpen ? copy.sidebar.close : copy.sidebar.open}
                aria-expanded={sidebarOpen}
                aria-controls="ops-sidebar"
              >
                <PanelLeft className="h-4 w-4" strokeWidth={1.75} />
              </button>
              <h1 className="min-w-0 truncate font-display text-lg font-semibold tracking-tight text-ink sm:text-xl">
                {detailTitle ?? pageTitle}
              </h1>
            </div>
            <div className="flex min-w-0 items-center justify-end gap-2">
              {detailActions ? <div className="hidden items-center gap-2 lg:flex">{detailActions}</div> : null}
            {showSwitcher ? (
              <div
                className={cn(
                  "flex shrink-0 gap-1 rounded-full bg-surface p-1",
                  projectLocked && "opacity-80",
                )}
                aria-disabled={projectLocked}
              >
                {(["starpay", "bitz"] as const).map((key) => {
                  const unavailable = key === "bitz";
                  return (
                  <button
                    key={key}
                    type="button"
                    disabled={projectLocked || unavailable}
                    aria-disabled={unavailable || projectLocked}
                    onClick={() => {
                      if (unavailable) return;
                      choose(key);
                    }}
                    className={cn(
                      "inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-medium transition-colors duration-200",
                      unavailable
                        ? "cursor-not-allowed text-muted opacity-40"
                        : scope === key
                          ? PROJECT_ACTIVE[key]
                          : "text-muted hover:text-ink",
                      projectLocked && !unavailable && "cursor-not-allowed",
                    )}
                  >
                    {copy.projects[key]}
                  </button>
                  );
                })}
              </div>
            ) : (
              <p className="shrink-0 text-sm font-medium">
                {copy.projects[scope === "bitz" ? "bitz" : scope === "starpay" ? "starpay" : fallback]}
              </p>
            )}
            </div>
          </div>
        </header>
        <main className="px-4 py-5 sm:px-6">
          {accountFrozen ? (
            <p className="mb-4 rounded-2xl bg-inset px-4 py-3 text-sm text-ink">{copy.readOnly}</p>
          ) : null}
          {children}
        </main>
        </div>
      </div>
    </div>
    </DashboardPageTitleProvider>
    </OpsChromeContext.Provider>
    </OpsEventsLiveProvider>
    </UserTimezoneProvider>
  );
}
