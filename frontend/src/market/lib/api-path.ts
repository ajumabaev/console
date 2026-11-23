/**
 * Next.js `trailingSlash: false` permanently redirects `/api/foo/` → `/api/foo` (308).
 * Keep every API path without a trailing slash (StarPay style).
 *
 * Under the multi-tenant storefront, shop APIs are remapped to
 * `/api/public/store/{slug}/…` via {@link storeApiPath}.
 */

import { getActiveStoreSlug } from "@/market/lib/store-slug";

function stripTrailingSlash(path: string): string {
  if (!path) return "/";
  const q = path.indexOf("?");
  const pathname = q >= 0 ? path.slice(0, q) : path;
  const query = q >= 0 ? path.slice(q) : "";
  const clean = pathname.replace(/\/+$/, "") || "/";
  return `${clean.startsWith("/") ? clean : `/${clean}`}${query}`;
}

function splitPathQuery(path: string): { pathname: string; query: string } {
  const q = path.indexOf("?");
  if (q < 0) return { pathname: path, query: "" };
  return { pathname: path.slice(0, q), query: path.slice(q) };
}

/** Prefixes that become `/public/store/{slug}{prefix…}` when a store slug is active. */
const STORE_SCOPED_ROOTS = [
  "/catalog",
  "/cart",
  "/checkout",
  "/orders",
  "/delivery",
  "/payments",
  "/me",
  "/activity",
] as const;

function isStoreScopedRelative(apiRelative: string): boolean {
  if (apiRelative === "/public/config") return true;
  // Market Telegram login is per-store (NikoVella used global /auth/telegram).
  if (apiRelative === "/auth/telegram") return true;
  for (const root of STORE_SCOPED_ROOTS) {
    if (apiRelative === root || apiRelative.startsWith(`${root}/`)) return true;
  }
  return false;
}

/**
 * Map legacy shop API paths onto public store endpoints.
 *
 * - `/api/catalog/nav` → `/api/public/store/{slug}/catalog/nav`
 * - `/catalog/nav` (apiFetch form) → `/public/store/{slug}/catalog/nav`
 * - `/public/config` → `/public/store/{slug}/config`
 * - auth (`/auth/*`) and other globals stay unchanged
 */
export function storeApiPath(path: string, slug?: string | null): string {
  const cleaned = stripTrailingSlash(path);
  const storeSlug = (slug ?? getActiveStoreSlug() ?? "").trim().toLowerCase();
  const { pathname, query } = splitPathQuery(cleaned);

  const hasApiPrefix = pathname === "/api" || pathname.startsWith("/api/");
  const apiRelative = hasApiPrefix
    ? pathname === "/api"
      ? "/"
      : pathname.slice("/api".length) || "/"
    : pathname;

  if (!storeSlug) {
    return `${pathname}${query}`;
  }

  // Already remapped for this (or any) store.
  if (
    apiRelative.startsWith("/public/store/") ||
    pathname.startsWith("/api/public/store/")
  ) {
    return `${pathname}${query}`;
  }

  let mappedRelative = apiRelative;
  if (apiRelative === "/public/config") {
    mappedRelative = `/public/store/${storeSlug}/config`;
  } else if (apiRelative === "/auth/telegram") {
    mappedRelative = `/public/store/${storeSlug}/auth/telegram`;
  } else if (isStoreScopedRelative(apiRelative)) {
    mappedRelative = `/public/store/${storeSlug}${apiRelative}`;
  } else {
    return `${pathname}${query}`;
  }

  if (hasApiPrefix) {
    return `/api${mappedRelative}${query}`;
  }
  return `${mappedRelative}${query}`;
}

export function normalizeApiPath(path: string, slug?: string | null): string {
  return storeApiPath(stripTrailingSlash(path), slug);
}

/**
 * Absolute browser/same-origin API path always starting with `/api`.
 * Use for bare `fetch` / `sendBeacon` (not {@link apiFetch}, which already prefixes `/api`).
 */
export function browserApiPath(path: string, slug?: string | null): string {
  const mapped = storeApiPath(stripTrailingSlash(path), slug);
  if (mapped === "/api" || mapped.startsWith("/api/") || mapped.startsWith("/api?")) {
    return mapped;
  }
  if (mapped.startsWith("/")) return `/api${mapped}`;
  return `/api/${mapped}`;
}
