"use client";

import { BagSimple, House, MagnifyingGlass, Package } from "@phosphor-icons/react";
import { useEffect, useRef, type ReactNode } from "react";

import { useAuth } from "@/market/components/auth/auth-provider";
import { useCart } from "@/market/components/cart/cart-provider";
import { QuantityStepper } from "@/market/components/cart/quantity-stepper";
import { LocalizedLink } from "@/market/components/ui/localized-link";
import { useStorefrontPath } from "@/market/lib/use-storefront-path";
import { Spinner } from "@/market/components/ui/spinner";
import { cn } from "@/market/lib/cn";
import { useBottomCtaState } from "@/market/lib/hooks/use-bottom-cta";
import { useVirtualKeyboardOpen } from "@/market/lib/hooks/use-virtual-keyboard";
import { dictionaries } from "@/market/lib/i18n";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { warmRouteData } from "@/market/lib/warm-app-data";

/** Publish live clearance so main spacer matches the floating pill (CTA / stack / tabs). */
function useMeasureBottomNavClearance(
  ref: React.RefObject<HTMLElement | null>,
  enabled: boolean,
  /** Re-bind when CTA mode changes (tabs ↔ stack ↔ dual). */
  modeKey: string,
) {
  useEffect(() => {
    // Must write on `.market-root` — it redefines `--bottom-nav-h` in CSS, so
    // `documentElement` assignments never reach the spacer / page padding.
    const tokenHost = () =>
      (document.querySelector(".market-root") as HTMLElement | null) ||
      document.documentElement;

    if (!enabled) {
      tokenHost().style.removeProperty("--bottom-nav-h");
      return;
    }

    let ro: ResizeObserver | null = null;
    let raf = 0;
    let onResize: (() => void) | null = null;
    const host = tokenHost();

    const bind = () => {
      const el = ref.current;
      if (!el) {
        raf = window.requestAnimationFrame(bind);
        return;
      }
      const sync = () => {
        const top = el.getBoundingClientRect().top;
        const clearance = Math.max(0, Math.ceil(window.innerHeight - top));
        host.style.setProperty("--bottom-nav-h", `${clearance}px`);
      };
      onResize = sync;
      sync();
      ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(sync) : null;
      ro?.observe(el);
      window.addEventListener("resize", sync);
    };

    bind();
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      ro?.disconnect();
      if (onResize) window.removeEventListener("resize", onResize);
      host.style.removeProperty("--bottom-nav-h");
    };
  }, [enabled, modeKey, ref]);
}

function navItemClass(active?: boolean) {
  return cn(
    "flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-full px-1",
    "transition-colors",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/35",
    active ? "bg-[var(--nav-active)] text-gold" : "text-muted",
  );
}

function NavItem({
  label,
  href,
  active,
  onWarm,
  children,
}: {
  label: string;
  href: string;
  active?: boolean;
  onWarm?: () => void;
  children: React.ReactNode;
}) {
  return (
    <LocalizedLink
      href={href}
      prefetch
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cn(navItemClass(active), "no-underline")}
      onPointerEnter={onWarm}
      onFocus={onWarm}
    >
      <span className="text-current">{children}</span>
      <span className="max-w-full truncate font-sans text-[0.625rem] font-medium leading-none tracking-cta">
        {label}
      </span>
    </LocalizedLink>
  );
}

function NavCtaFrame({
  label,
  navRef,
  children,
}: {
  label: string;
  navRef?: React.RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  return (
    <nav
      ref={navRef}
      className={cn(
        "fixed-frame fixed z-50 shrink-0",
        "bottom-[calc(var(--bottom-nav-offset)+env(safe-area-inset-bottom,0px)+var(--tg-safe-bottom,0px))]",
        /* Beat .fixed-frame left/right:0 so the pill keeps side gaps. */
        "!left-3 !right-3",
      )}
      aria-label={label}
    >
      {children}
    </nav>
  );
}

function DefaultTabs({
  path,
  count,
  brand,
  labels,
  locale,
  userId,
}: {
  path: string;
  count: number;
  brand: string;
  labels: { home: string; search: string; cart: string; orders: string };
  locale: string;
  userId?: number | null;
}) {
  const isHome = path === "/";
  const isSearch = path === "/search";
  const isCart = path === "/cart" || path.startsWith("/checkout");
  const isOrders = path === "/orders";
  const warm = (href: string) => () => warmRouteData(href, { locale, userId });

  return (
    <ul className="grid h-[var(--bottom-nav-height)] w-full grid-cols-4 gap-1 p-0.5" aria-label={brand}>
      <li className="min-w-0">
        <NavItem label={labels.home} href="/" active={isHome} onWarm={warm("/")}>
          <House weight={isHome ? "fill" : "regular"} size={22} />
        </NavItem>
      </li>
      <li className="min-w-0">
        <NavItem label={labels.search} href="/search" active={isSearch} onWarm={warm("/search")}>
          <MagnifyingGlass weight={isSearch ? "fill" : "regular"} size={22} />
        </NavItem>
      </li>
      <li className="min-w-0">
        <NavItem label={labels.cart} href="/cart" active={isCart} onWarm={warm("/cart")}>
          <span className="relative inline-flex">
            <BagSimple weight={isCart ? "fill" : "regular"} size={22} />
            {count > 0 ? (
              <span className="absolute -right-2 -top-1 min-w-[0.9rem] rounded-full bg-danger px-1 text-center font-sans text-[8px] leading-[0.9rem] text-white">
                {count > 99 ? "99+" : count}
              </span>
            ) : null}
          </span>
        </NavItem>
      </li>
      <li className="min-w-0">
        <NavItem label={labels.orders} href="/orders" active={isOrders} onWarm={warm("/orders")}>
          <Package weight={isOrders ? "fill" : "regular"} size={22} />
        </NavItem>
      </li>
    </ul>
  );
}

const ctaClassName = cn(
  "flex h-12 w-full items-center justify-center rounded-full",
  "bg-cta text-sm font-semibold text-[var(--on-cta)]",
  "transition ",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/35",
  "disabled:pointer-events-none disabled:opacity-50",
);

const secondaryClassName = cn(
  "flex h-[var(--bottom-nav-height)] min-w-0 flex-1 items-center justify-center rounded-full",
  "bg-[var(--nav-bg)] text-sm font-semibold text-ink",
  "transition ",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/35",
  "disabled:pointer-events-none disabled:opacity-60",
);

/** Floating pill bottom nav — page CTA can replace / expand the default tabs. */
export function MobileBottomNav() {
  const { locale } = useClientLocale();
  const { user } = useAuth();
  const t = dictionaries[locale];
  const path = useStorefrontPath();
  const { count } = useCart();
  const pageCta = useBottomCtaState();
  const keyboardOpen = useVirtualKeyboardOpen();
  const userId = user?.id ?? null;
  const navRef = useRef<HTMLElement | null>(null);

  const tabLabels = { home: t.home, search: t.search, cart: t.cart, orders: t.orders };

  const ctaModeKey = pageCta
    ? [
        pageCta.keepTabs ? "tabs" : "",
        pageCta.stack ? "stack" : "",
        pageCta.secondary?.label ? "dual" : "",
        pageCta.quantity ? "qty" : "",
        pageCta.label,
      ].join("|")
    : "default";

  useMeasureBottomNavClearance(navRef, !keyboardOpen, ctaModeKey);

  if (keyboardOpen) return null;

  if (pageCta?.keepTabs) {
    return (
      <nav
        ref={navRef}
        className={cn(
          "fixed-frame fixed z-50 shrink-0",
          "bottom-[calc(var(--bottom-nav-offset)+env(safe-area-inset-bottom,0px)+var(--tg-safe-bottom,0px))]",
          "!left-3 !right-3",
          "overflow-hidden rounded-[1.75rem] bg-[var(--nav-bg)] sb-elev-nav",
        )}
        aria-label={pageCta.label}
      >
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <div className="min-w-0">
            <p className="font-sans text-[13px] font-medium tracking-body text-muted sm:text-[14px]">
              {pageCta.detail || t.total}
            </p>
            <p className="mt-1 font-display text-[15px] font-bold tracking-price text-ink">
              {pageCta.detailValue}
            </p>
          </div>
          <button
            type="button"
            className={cn(
              ctaClassName,
              "relative h-auto !w-auto shrink-0 flex-col gap-0.5 px-5 py-2.5 leading-none",
              pageCta.loading && "!opacity-60",
              "!bg-gold !text-[var(--on-gold)]",
            )}
            disabled={pageCta.disabled || pageCta.loading}
            aria-busy={pageCta.loading || undefined}
            aria-label={
              pageCta.sublabel ? `${pageCta.label}, ${pageCta.sublabel}` : pageCta.label
            }
            onClick={pageCta.onClick}
          >
            {/* Label stays in layout (hidden while loading) so the button never changes width. */}
            <span
              className={cn("flex flex-col items-center gap-0.5", pageCta.loading && "invisible")}
            >
              <span className="text-[14px] font-semibold">{pageCta.label}</span>
              {pageCta.sublabel ? (
                <span className="text-[10px] font-normal opacity-90">{pageCta.sublabel}</span>
              ) : null}
            </span>
            {pageCta.loading ? (
              <span className="absolute inset-0 flex items-center justify-center">
                <Spinner size={22} className="text-current" label={pageCta.label} />
              </span>
            ) : null}
          </button>
        </div>
        <div className="mx-4 h-px bg-ink/[0.07]" aria-hidden />
        <DefaultTabs
          path={path}
          count={count}
          brand={t.brand}
          labels={tabLabels}
          locale={locale}
          userId={userId}
        />
      </nav>
    );
  }

  if (pageCta?.stack) {
    return (
      <nav
        ref={navRef}
        className={cn(
          "fixed-frame fixed z-50 shrink-0",
          "bottom-[calc(var(--bottom-nav-offset)+env(safe-area-inset-bottom,0px)+var(--tg-safe-bottom,0px))]",
          "!left-3 !right-3",
          "overflow-hidden rounded-[1.75rem] bg-[var(--nav-bg)] sb-elev-nav",
        )}
        aria-label={pageCta.label}
      >
        <div className="space-y-2.5 px-3 py-3">
          {pageCta.detail || pageCta.detailValue ? (
            <div className="flex items-baseline justify-between gap-3 px-1">
              <span className="font-sans text-[13px] font-medium tracking-body text-muted sm:text-[14px]">
                {pageCta.detail || t.total}
              </span>
              <span className="font-display text-[15px] font-bold tracking-price text-ink">
                {pageCta.detailValue}
              </span>
            </div>
          ) : null}
          <button
            type="button"
            className={cn(
              ctaClassName,
              pageCta.accent && "!bg-gold !text-[var(--on-gold)] !rounded-full sb-elev-card",
            )}
            disabled={pageCta.disabled || pageCta.loading}
            aria-busy={pageCta.loading || undefined}
            onClick={pageCta.onClick}
          >
            {pageCta.loading ? (
              <Spinner size={22} className="text-current" label={pageCta.label} />
            ) : (
              pageCta.label
            )}
          </button>
        </div>
      </nav>
    );
  }

  if (pageCta) {
    const primaryClassName = cn(
      ctaClassName,
      "h-[var(--bottom-nav-height)]",
      pageCta.accent && "!bg-gold !text-[var(--on-gold)] !rounded-full sb-elev-card",
      (pageCta.secondary || pageCta.quantity) && "min-w-0 flex-1",
    );
    const primaryButton = (
      <button
        type="button"
        className={primaryClassName}
        disabled={pageCta.disabled || pageCta.loading}
        aria-busy={pageCta.loading || undefined}
        onClick={pageCta.onClick}
      >
        {pageCta.loading ? (
          <Spinner size={22} className="text-current" label={pageCta.label} />
        ) : (
          pageCta.label
        )}
      </button>
    );

    if (pageCta.quantity) {
      return (
        <NavCtaFrame label={pageCta.label} navRef={navRef}>
          <div className="flex gap-2">
            <QuantityStepper
              size="md"
              className="min-w-0 flex-1 !h-[var(--bottom-nav-height)] !rounded-full !border-transparent !bg-[var(--card-bg)] sb-elev-card"
              value={pageCta.quantity.value}
              max={pageCta.quantity.max}
              disabled={pageCta.quantity.disabled}
              onChange={pageCta.quantity.onChange}
            />
            {primaryButton}
          </div>
        </NavCtaFrame>
      );
    }

    const secondaryButton = pageCta.secondary?.label ? (
      <button
        type="button"
        className={secondaryClassName}
        disabled={pageCta.secondary.disabled || pageCta.secondary.loading}
        aria-busy={pageCta.secondary.loading || undefined}
        aria-label={pageCta.secondary.ariaLabel}
        onClick={pageCta.secondary.onClick}
      >
        {pageCta.secondary.loading ? (
          <Spinner size={22} className="text-current" label={pageCta.secondary.label} />
        ) : (
          pageCta.secondary.label
        )}
      </button>
    ) : null;

    return (
      <NavCtaFrame label={pageCta.label} navRef={navRef}>
        <div className="flex gap-2">
          {pageCta.secondaryFirst && secondaryButton ? secondaryButton : primaryButton}
          {pageCta.secondaryFirst && secondaryButton ? primaryButton : secondaryButton}
        </div>
      </NavCtaFrame>
    );
  }

  return (
    <nav
      ref={navRef}
      className={cn(
        "fixed-frame fixed z-50 shrink-0",
        "bottom-[calc(var(--bottom-nav-offset)+env(safe-area-inset-bottom,0px)+var(--tg-safe-bottom,0px))]",
        "!left-3 !right-3",
        "rounded-full bg-[var(--nav-bg)] sb-elev-nav",
      )}
      aria-label={t.brand}
    >
      <DefaultTabs
        path={path}
        count={count}
        brand={t.brand}
        labels={tabLabels}
        locale={locale}
        userId={userId}
      />
    </nav>
  );
}
