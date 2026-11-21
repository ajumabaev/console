"use client";

import {
  createContext,
  useContext,
  useLayoutEffect,
  type ReactNode,
} from "react";

import {
  getStoreSlugCookieName,
  setActiveStoreSlug,
} from "@/market/lib/store-slug";

const StoreSlugContext = createContext<string>("");

function persistStoreSlugCookie(slug: string) {
  if (typeof document === "undefined") return;
  const maxAge = 60 * 60 * 24 * 365;
  document.cookie = `${getStoreSlugCookieName()}=${encodeURIComponent(slug)}; path=/; max-age=${maxAge}; samesite=lax`;
}

export function StoreSlugProvider({
  slug,
  children,
}: {
  slug: string;
  children: ReactNode;
}) {
  const normalized = slug.trim().toLowerCase();
  // Sync before paint so first client fetch/localizePath sees the slug.
  setActiveStoreSlug(normalized);

  useLayoutEffect(() => {
    setActiveStoreSlug(normalized);
    persistStoreSlugCookie(normalized);
    // Do not clear on unmount — soft-nav / notFound can unmount the shop tree
    // briefly and then LocalizedLink would emit `/{locale}/orders` (StoreBox 404).
  }, [normalized]);

  return (
    <StoreSlugContext.Provider value={normalized}>
      {children}
    </StoreSlugContext.Provider>
  );
}

export function useStoreSlug(): string {
  const slug = useContext(StoreSlugContext);
  if (!slug) {
    throw new Error("useStoreSlug must be used within StoreSlugProvider");
  }
  return slug;
}

export function useStoreSlugOptional(): string | null {
  const slug = useContext(StoreSlugContext);
  return slug || null;
}
