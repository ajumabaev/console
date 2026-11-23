"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type { Locale } from "@/market/lib/i18n";
import { isKnownLanguage } from "@/market/lib/i18n/locale";
import {
  applyClientLocale,
  readStoredLocale,
  resolveBootLocale,
  setCurrentLocale,
  writeStoredLocale,
} from "@/market/lib/locale-preference";
import { getLocaleFromPathname, swapLocale } from "@/market/lib/i18n/locale";
import {
  hardNavigateTo,
  preferHardStorefrontNavigation,
} from "@/market/lib/storefront-navigation";

type LocaleContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  ready: boolean;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const hardNav = preferHardStorefrontNavigation();
  const [locale, setLocaleState] = useState<Locale>(() => {
    const next = resolveBootLocale(pathname);
    setCurrentLocale(next);
    return next;
  });
  const [ready, setReady] = useState(false);
  const intendedLocaleRef = useRef<Locale | null>(null);

  const applyLocale = useCallback((next: Locale, persist: boolean) => {
    applyClientLocale(next);
    setLocaleState(next);
    if (persist) {
      writeStoredLocale(next);
    }
  }, []);

  useLayoutEffect(() => {
    const fromUrl = getLocaleFromPathname(pathname);

    // Explicit Settings / setLocale navigation in flight — wait for URL to catch up.
    if (intendedLocaleRef.current) {
      if (fromUrl && fromUrl !== intendedLocaleRef.current) {
        return;
      }
      intendedLocaleRef.current = null;
      if (fromUrl) {
        applyLocale(fromUrl, true);
        setReady(true);
        return;
      }
    }

    const stored = readStoredLocale();
    if (stored) {
      // Sticky preference: refresh cookie/LS, never re-detect from TG/browser.
      applyLocale(stored, true);
      if (fromUrl && fromUrl !== stored) {
        const nextPath = swapLocale(pathname, stored);
        if (nextPath !== pathname) {
          if (hardNav) hardNavigateTo(nextPath);
          else router.replace(nextPath);
          return;
        }
      }
      setReady(true);
      return;
    }

    // First visit: detect once (TG → browser → URL), then persist.
    const detected = resolveBootLocale(pathname);
    applyLocale(detected, true);
    if (fromUrl && fromUrl !== detected) {
      const nextPath = swapLocale(pathname, detected);
      if (nextPath !== pathname) {
        if (hardNav) hardNavigateTo(nextPath);
        else router.replace(nextPath);
        return;
      }
    }
    setReady(true);
  }, [applyLocale, hardNav, pathname, router]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback(
    (next: Locale) => {
      if (!isKnownLanguage(next)) return;
      intendedLocaleRef.current = next;
      applyLocale(next, true);
      const nextPath = swapLocale(pathname, next);
      if (nextPath !== pathname) {
        if (hardNav) hardNavigateTo(nextPath);
        else router.push(nextPath);
      } else {
        intendedLocaleRef.current = null;
      }
    },
    [applyLocale, hardNav, pathname, router],
  );

  const value = useMemo(() => ({ locale, setLocale, ready }), [locale, setLocale, ready]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocaleContext() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useLocaleContext must be used within LocaleProvider");
  return ctx;
}

/** Safe outside LocaleProvider (root/market not-found, status shells). */
export function useLocaleContextOptional(): LocaleContextValue | null {
  return useContext(LocaleContext);
}
