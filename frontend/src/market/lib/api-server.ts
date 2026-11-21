import { cache } from "react";

import { internalServiceHeaders } from "@/lib/internal-token";
import { normalizeApiPath } from "@/market/lib/api-path";
import type { Locale } from "@/market/lib/i18n/locale";
import type { PublicConfig } from "@/market/lib/catalog";
import { getActiveStoreSlug } from "@/market/lib/store-slug";

/**
 * Absolute backend base ending in `/api`.
 * `API_INTERNAL_URL` may be origin-only (`http://backend:8000`) or already include `/api`.
 * Paths from {@link normalizeApiPath} are `/public/…` / `/catalog/…` (no `/api` prefix).
 */
function apiBase(): string {
  const raw = (process.env.API_INTERNAL_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
  return /\/api$/i.test(raw) ? raw : `${raw}/api`;
}

export function apiUrl(path: string): string {
  return `${apiBase()}${normalizeApiPath(path)}`;
}

export function localeHeaders(locale: Locale): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": locale,
    "X-Locale": locale,
  };
  const storeSlug = getActiveStoreSlug();
  if (storeSlug) {
    headers["X-Store-Slug"] = storeSlug;
  }
  Object.assign(headers, internalServiceHeaders());
  return headers;
}

export async function serverFetch<T>(path: string, locale: Locale): Promise<T> {
  const res = await fetch(apiUrl(path), {
    headers: localeHeaders(locale),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`API ${res.status} ${path}`);
  }
  return res.json() as Promise<T>;
}

export async function serverFetchQuiet<T>(path: string, locale: Locale, fallback: T): Promise<T> {
  try {
    return await serverFetch<T>(path, locale);
  } catch {
    return fallback;
  }
}

/** Deduped within a single RSC request (layout + page + metadata). */
export const getPublicConfig = cache(async (locale: Locale): Promise<PublicConfig> => {
  return serverFetchQuiet<PublicConfig>(
    `/public/config`,
    locale,
    {
      locale,
      default_currency: "USD",
      maintenance: false,
      copy: {},
    },
  );
});
