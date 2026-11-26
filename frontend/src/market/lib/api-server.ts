import "server-only";

import { cache } from "react";

import { internalServiceHeaders } from "@/lib/internal-token";
import { normalizeApiPath } from "@/market/lib/api-path";
import type { Locale } from "@/market/lib/i18n/locale";
import type { PublicConfig } from "@/market/lib/catalog";
import { getActiveStoreSlug } from "@/market/lib/store-slug";
import { getServerStoreSlug } from "@/market/lib/store-slug-server";

/**
 * Absolute backend base ending in `/api`.
 * `API_INTERNAL_URL` may be origin-only (`http://backend:8000`) or already include `/api`.
 * Paths from {@link normalizeApiPath} are `/public/…` / `/catalog/…` (no `/api` prefix).
 */
function apiBase(): string {
  const raw = (process.env.API_INTERNAL_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
  return /\/api$/i.test(raw) ? raw : `${raw}/api`;
}

export function apiUrl(path: string, storeSlug?: string | null): string {
  return `${apiBase()}${normalizeApiPath(path, storeSlug)}`;
}

export function localeHeaders(locale: Locale, storeSlug?: string | null): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": locale,
    "X-Locale": locale,
  };
  const slug = (storeSlug ?? getActiveStoreSlug() ?? "").trim().toLowerCase();
  if (slug) {
    headers["X-Store-Slug"] = slug;
  }
  Object.assign(headers, internalServiceHeaders());
  return headers;
}

export async function serverFetch<T>(
  path: string,
  locale: Locale,
  storeSlug?: string | null,
): Promise<T> {
  const slug = (storeSlug ?? (await getServerStoreSlug()) ?? getActiveStoreSlug()) || null;
  const res = await fetch(apiUrl(path, slug), {
    headers: localeHeaders(locale, slug),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`API ${res.status} ${path}`);
  }
  return res.json() as Promise<T>;
}

/** Public store config is shared by every visitor: cache it so store routes can be ISR (static). */
const PUBLIC_CONFIG_REVALIDATE_S = 30;

export function publicConfigCacheTag(storeSlug: string): string {
  return `store-config:${storeSlug.trim().toLowerCase()}`;
}

async function serverFetchCached<T>(
  path: string,
  locale: Locale,
  storeSlug: string,
  revalidate: number,
): Promise<T> {
  const slug = storeSlug.trim().toLowerCase();
  const res = await fetch(apiUrl(path, slug), {
    headers: localeHeaders(locale, slug),
    next: { revalidate, tags: [publicConfigCacheTag(slug)] },
  });
  if (!res.ok) {
    throw new Error(`API ${res.status} ${path}`);
  }
  return res.json() as Promise<T>;
}

export async function serverFetchQuiet<T>(
  path: string,
  locale: Locale,
  fallback: T,
  storeSlug?: string | null,
): Promise<T> {
  try {
    return await serverFetch<T>(path, locale, storeSlug);
  } catch {
    return fallback;
  }
}

/** Deduped within a single RSC request (layout + page + metadata). */
export const getPublicConfig = cache(
  async (locale: Locale, storeSlug?: string | null): Promise<PublicConfig> => {
    const fallback: PublicConfig = {
      locale,
      default_currency: "USD",
      maintenance: false,
      copy: {},
    };
    // Explicit slug (route param) keeps the page static; the header fallback makes it dynamic.
    const slug = storeSlug ?? (await getServerStoreSlug());
    if (!slug) {
      return serverFetchQuiet<PublicConfig>(`/public/config`, locale, fallback, slug);
    }
    try {
      return await serverFetchCached<PublicConfig>(
        `/public/config`,
        locale,
        slug,
        PUBLIC_CONFIG_REVALIDATE_S,
      );
    } catch {
      return fallback;
    }
  },
);