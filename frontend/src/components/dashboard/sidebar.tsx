"use client";

import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { X } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { DASHBOARD_NAV_ICONS } from "@/components/dashboard/dashboard-nav";
import { Button } from "@/components/ui/button";
import { LocalizedLink } from "@/components/ui/localized-link";
import {
  DASHBOARD_NAV_ORDER,
  type DashboardCopy,
  type DashboardNavKey,
  dashboardNavHref,
} from "@/content/dashboard/messages";
import { cn } from "@/lib/cn";
import { useDashboardLayer } from "@/lib/dashboard-layer";
import {
  fillDateTemplate,
  formatLocaleDate,
} from "@/lib/format";
import { localizePath } from "@/lib/locale";
import {
  SIDEBAR_ICON_WIDTH,
  SIDEBAR_MAX_WIDTH,
  clampSidebarWidth,
  isSidebarIconMode,
  persistSidebarWidth,
} from "@/lib/sidebar";
import { warmDashboardRoute } from "@/lib/warm-dashboard-data";
import type { MePlan, NavBadges, PlanCode } from "@/types/api";
import type { Locale } from "@/types/landing";

type DashboardSidebarProps = {
  copy: DashboardCopy;
  locale: Locale;
  /** Visible nav keys after permission filter. Defaults to full order. */
  navKeys?: readonly DashboardNavKey[];
  open: boolean;
  width: number;
  ready?: boolean;
  plan?: MePlan | null;
  navBadges?: NavBadges;
  /** When plan is locked, only home remains navigable. */
  planLocked?: boolean;
  userTimezone?: string | null;
  onManagePlan?: () => void;
  isPlatformAdmin?: boolean;
  onWidthChange: (width: number) => void;
  onClose: () => void;
};

function isNavActive(pathname: string, locale: Locale, key: DashboardNavKey): boolean {
  const href = localizePath(dashboardNavHref(key), locale);
  if (key === "home") {
    return pathname === href || pathname === `${href}/`;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function planDisplayName(
  plan: MePlan | null | undefined,
  labels: DashboardCopy["plan"]["labels"],
): string {
  if (!plan || plan.status === "none") {
    return labels.start;
  }
  if (!plan.code) return labels.start;
  const code = plan.code as PlanCode;
  return labels[code] ?? labels.start;
}

function planStatusLine(
  plan: MePlan | null | undefined,
  copy: DashboardCopy["plan"],
  locale: Locale,
  timeZone?: string | null,
): string {
  if (!plan || plan.status === "none") return copy.none;
  if (plan.status === "expired") return copy.expired;
  const date = formatLocaleDate(plan.active_until, locale, { timeZone });
  if (!date) return copy.none;
  return fillDateTemplate(copy.activeUntil, date);
}

export function DashboardSidebar({
  copy,
  locale,
  navKeys = DASHBOARD_NAV_ORDER,
  open,
  width,
  ready = true,
  plan = null,
  navBadges = { orders: 0, customers: 0 },
  planLocked = false,
  userTimezone = null,
  onManagePlan,
  isPlatformAdmin = false,
  onWidthChange,
  onClose,
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const homeHref = localizePath("/dashboard", locale);
  // Always false on SSR + first client paint to match HTML; sync after mount.
  const [isDesktop, setIsDesktop] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);

  useLayoutEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Mobile drawer only — desktop rail stays open without exclusive layer ownership.
  useDashboardLayer(open && !isDesktop, onClose, {
    id: "dashboard-sidebar",
  });

  /**
   * Icon rail only after mount (`ready`) so SSR/client first paint match.
   * Width before ready is applied via CSS `--sidebar-boot-width`, not React tree.
   */
  const iconMode = ready && isDesktop && isSidebarIconMode(width);

  const commitWidth = useCallback(
    (next: number) => {
      const clamped = clampSidebarWidth(next);
      onWidthChange(clamped);
      persistSidebarWidth(clamped);
    },
    [onWidthChange],
  );

  const onResizePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      event.preventDefault();
      dragRef.current = { startX: event.clientX, startWidth: width };
      setDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [width],
  );

  const onResizePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!dragRef.current) return;
      const delta = event.clientX - dragRef.current.startX;
      onWidthChange(clampSidebarWidth(dragRef.current.startWidth + delta));
    },
    [onWidthChange],
  );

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
        commitWidth(width - step);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        commitWidth(width + step);
      } else if (event.key === "Home") {
        event.preventDefault();
        commitWidth(SIDEBAR_ICON_WIDTH);
      } else if (event.key === "End") {
        event.preventDefault();
        commitWidth(SIDEBAR_MAX_WIDTH);
      }
    },
    [commitWidth, width],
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

  const navList = (
    <nav
      className={cn(
        "flex min-h-0 flex-1 flex-col overflow-y-auto py-2",
        iconMode ? "px-2" : "px-3",
      )}
    >
      <ul className={cn("space-y-1", iconMode && "flex flex-col items-center")}>
        {navKeys.map((key) => {
          const Icon = DASHBOARD_NAV_ICONS[key];
          const bareHref = dashboardNavHref(key);
          const active = isNavActive(pathname, locale, key);
          const label = copy.nav[key];
          const warm = () => warmDashboardRoute(bareHref);
          const locked = planLocked && key !== "home";
          const badgeCount =
            key === "orders"
              ? navBadges.orders
              : key === "customers"
                ? navBadges.customers
                : 0;
          const showBadge = badgeCount > 0;

          const className = cn(
            "group relative flex items-center rounded-full text-sm font-medium transition-colors duration-200",
            iconMode
              ? "h-10 w-10 shrink-0 justify-center"
              : "min-h-10 gap-2.5 px-3 py-2",
            locked
              ? "cursor-not-allowed text-muted/50"
              : active
                ? "bg-accent text-on-accent"
                : "text-muted hover:bg-canvas hover:text-ink",
          );

          const content = (
            <>
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0 transition-colors duration-200",
                  locked
                    ? "text-muted/50"
                    : active
                      ? "text-on-accent"
                      : "text-muted group-hover:text-ink",
                )}
                strokeWidth={active && !locked ? 2.25 : 1.75}
                aria-hidden
              />
              <span className={cn("min-w-0 flex-1 truncate", iconMode && "sr-only")}>
                {label}
              </span>
              {showBadge ? (
                iconMode ? (
                  <span
                    className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-danger"
                    aria-hidden
                  />
                ) : (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1.5 text-[10px] font-semibold tabular-nums text-black">
                    {badgeCount}
                  </span>
                )
              ) : null}
            </>
          );

          return (
            <li key={key}>
              {locked ? (
                <span
                  title={label}
                  aria-disabled="true"
                  className={className}
                >
                  {content}
                </span>
              ) : (
                <LocalizedLink
                  href={bareHref}
                  prefetch={false}
                  title={iconMode ? label : undefined}
                  onPointerEnter={warm}
                  onFocus={warm}
                  onClick={() => {
                    if (
                      typeof window !== "undefined" &&
                      window.matchMedia("(max-width: 1023px)").matches
                    ) {
                      onClose();
                    }
                  }}
                  className={className}
                >
                  {content}
                </LocalizedLink>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );

  const showPlanCard =
    !isPlatformAdmin &&
    !iconMode &&
    plan != null &&
    plan.status !== "none" &&
    (plan.status === "active" || Boolean(plan.code));

  const planCard = showPlanCard ? (
    <div className="m-3 mt-auto shrink-0 rounded-2xl bg-inset p-3.5">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
        {planDisplayName(plan, copy.plan.labels)}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        {planStatusLine(plan, copy.plan, locale, userTimezone)}
      </p>
      {onManagePlan ? (
        <Button
          variant="outline"
          className="mt-2 h-9 w-full justify-center rounded-full bg-surface text-xs"
          onClick={onManagePlan}
        >
          {copy.plan.managePlan}
        </Button>
      ) : null}
    </div>
  ) : null;

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/50 transition-opacity duration-200 lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onClose}
        aria-hidden={!open}
      />
      <aside
        id="dashboard-sidebar"
        suppressHydrationWarning
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[min(100%,15rem)] flex-col bg-surface lg:w-[var(--sidebar-width)]",
          ready && !dragging && "transition-[transform,width] duration-200 ease-out",
          open ? "translate-x-0" : "-translate-x-full",
        )}
        style={
          {
            "--sidebar-width": ready
              ? `${width}px`
              : "var(--sidebar-boot-width, 240px)",
          } as CSSProperties
        }
        data-icon-mode={iconMode ? "true" : undefined}
      >
        <div
          className={cn(
            "flex items-center gap-2 py-4",
            iconMode ? "justify-center px-2" : "justify-between px-4",
          )}
        >
          <Logo
            alt="StoreBox"
            href={homeHref}
            size="sm"
            className={cn(iconMode && "gap-0 [&_span]:sr-only")}
            onClick={() => {
              if (
                typeof window !== "undefined" &&
                window.matchMedia("(max-width: 1023px)").matches
              ) {
                onClose();
              }
            }}
          />
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-canvas hover:text-ink lg:hidden"
            onClick={onClose}
            aria-label={copy.header.closeSidebar}
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>
        {navList}
        {planCard}
        {/* Only after ready so SSR/first paint never diverge on the resize handle. */}
        {ready && open ? (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={copy.header.resizeSidebar}
            aria-valuemin={SIDEBAR_ICON_WIDTH}
            aria-valuemax={SIDEBAR_MAX_WIDTH}
            aria-valuenow={width}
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
    </>
  );
}
