"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { useStoreSlugOptional } from "@/market/components/store-slug-provider";
import { shouldKeepStorefrontStackLayer } from "@/market/lib/checkout-flow";
import { localizePath, stripLocale, type Locale } from "@/market/lib/i18n/locale";
import {
  resolveStorefrontNavMode,
  type StorefrontNavMode,
} from "@/market/lib/storefront-nav-mode";
import {
  isDeepStorefrontRoute,
  isPrimaryStorefrontTabPath,
  STOREFRONT_TAB_PATHS,
  storefrontTabFromPath,
  type StorefrontTabId,
} from "@/market/lib/storefront-tabs";
import { useClientLocale } from "@/market/lib/use-client-locale";

export type StorefrontViewLayer = "tabs" | "stack";

type StorefrontTabContextValue = {
  mode: StorefrontNavMode;
  isTabShell: boolean;
  activeTab: StorefrontTabId;
  viewLayer: StorefrontViewLayer;
  /** True when primary tab panels are shown instead of route children. */
  isShowingPrimaryTabs: boolean;
  setTab: (tab: StorefrontTabId) => void;
  /** Bare app path for chrome (/, /cart, …) — respects tab-shell state. */
  displayPath: string;
};

const StorefrontTabContext = createContext<StorefrontTabContextValue | null>(null);

export function useStorefrontTab(): StorefrontTabContextValue {
  const ctx = useContext(StorefrontTabContext);
  if (!ctx) {
    throw new Error("useStorefrontTab must be used within StorefrontTabProvider");
  }
  return ctx;
}

export function useStorefrontTabOptional(): StorefrontTabContextValue | null {
  return useContext(StorefrontTabContext);
}

function replaceStorefrontUrl(barePath: string, locale: Locale, storeSlug: string | null): void {
  if (typeof window === "undefined") return;
  const href = localizePath(barePath, locale, storeSlug);
  const state =
    typeof window.history.state === "object" && window.history.state !== null
      ? { ...window.history.state }
      : {};
  window.history.replaceState(
    { ...state, storefrontTabShell: true },
    "",
    href,
  );
}

export function StorefrontTabProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const barePath = stripLocale(pathname || "/");
  const { locale } = useClientLocale();
  const storeSlug = useStoreSlugOptional();

  // First paint must match SSR (`next`); enable tab-shell after hydration (TG mobile).
  const [mode, setMode] = useState<StorefrontNavMode>("next");
  useLayoutEffect(() => {
    setMode(resolveStorefrontNavMode());
  }, []);
  const isTabShell = mode === "tab-shell";

  const [activeTab, setActiveTab] = useState<StorefrontTabId>(
    () => storefrontTabFromPath(barePath) ?? "home",
  );
  const [viewLayer, setViewLayer] = useState<StorefrontViewLayer>(() =>
    isTabShell && isDeepStorefrontRoute(barePath) ? "stack" : "tabs",
  );

  useEffect(() => {
    if (!isTabShell) return;
    const path = stripLocale(pathname || "/");
    if (shouldKeepStorefrontStackLayer(path)) {
      setViewLayer("stack");
      return;
    }
    if (isDeepStorefrontRoute(path)) {
      setViewLayer("stack");
      return;
    }
    setViewLayer("tabs");
    const tab = storefrontTabFromPath(path);
    if (tab) setActiveTab(tab);
  }, [isTabShell, pathname]);

  useEffect(() => {
    if (!isTabShell) return;
    const onPopState = () => {
      const path = stripLocale(`${window.location.pathname}${window.location.search}` || "/");
      if (shouldKeepStorefrontStackLayer(path) || isDeepStorefrontRoute(path)) {
        setViewLayer("stack");
        return;
      }
      setViewLayer("tabs");
      const tab = storefrontTabFromPath(path);
      if (tab) setActiveTab(tab);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [isTabShell]);

  const setTab = useCallback(
    (tab: StorefrontTabId) => {
      if (!isTabShell) return;
      setActiveTab(tab);
      setViewLayer("tabs");
      const target = STOREFRONT_TAB_PATHS[tab];
      replaceStorefrontUrl(target, locale, storeSlug);
      if (
        isDeepStorefrontRoute(barePath) &&
        isPrimaryStorefrontTabPath(target)
      ) {
        router.replace(localizePath(target, locale, storeSlug));
      }
    },
    [barePath, isTabShell, locale, router, storeSlug],
  );

  const isShowingPrimaryTabs = isTabShell && viewLayer === "tabs";

  const displayPath = useMemo(() => {
    if (isShowingPrimaryTabs) {
      return STOREFRONT_TAB_PATHS[activeTab];
    }
    return barePath;
  }, [activeTab, barePath, isShowingPrimaryTabs]);

  const value = useMemo<StorefrontTabContextValue>(
    () => ({
      mode,
      isTabShell,
      activeTab,
      viewLayer,
      isShowingPrimaryTabs,
      setTab,
      displayPath,
    }),
    [activeTab, displayPath, isShowingPrimaryTabs, isTabShell, mode, setTab, viewLayer],
  );

  return (
    <StorefrontTabContext.Provider value={value}>{children}</StorefrontTabContext.Provider>
  );
}

/** Hook for shop chrome / nav active states in tab-shell mode. */
export function useStorefrontDisplayPath(): string {
  const pathname = usePathname();
  const ctx = useStorefrontTabOptional();
  if (ctx?.isTabShell) return ctx.displayPath;
  return stripLocale(pathname || "/");
}