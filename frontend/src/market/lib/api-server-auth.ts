import { cookies } from "next/headers";

import type { Locale } from "@/market/lib/i18n/locale";

import { apiUrl, localeHeaders } from "@/market/lib/api-server";

async function cookieHeader(): Promise<string | undefined> {
  const jar = await cookies();
  const pairs = jar.getAll().map((entry) => `${entry.name}=${entry.value}`);
  return pairs.length ? pairs.join("; ") : undefined;
}

export async function hasAuthSession(): Promise<boolean> {
  const jar = await cookies();
  return Boolean(jar.get("storebox_access")?.value || jar.get("storebox_refresh")?.value);
}

/** Authenticated fetch; returns null when the resource is missing or inaccessible. */
export async function serverFetchAuth<T>(path: string, locale: Locale): Promise<T | null> {
  const cookie = await cookieHeader();
  if (!cookie) return null;

  const res = await fetch(apiUrl(path), {
    headers: {
      ...localeHeaders(locale),
      Cookie: cookie,
    },
    cache: "no-store",
  });
  if (res.status === 404 || res.status === 401 || res.status === 403 || res.status === 400 || res.status >= 500) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`API ${res.status} ${path}`);
  }
  return res.json() as Promise<T>;
}
