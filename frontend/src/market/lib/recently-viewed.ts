import { migrateStorageValue } from "@/market/lib/storage-migrate";

const STORAGE_KEY = "storebox-recently-viewed";
const MAX_ITEMS = 12;

export function readViewedSlugs(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = migrateStorageValue(window.localStorage, STORAGE_KEY, "-recently-viewed") || "[]";
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is string => typeof value === "string" && value.trim().length > 0);
  } catch {
    return [];
  }
}

export function rememberViewedSlug(slug: string) {
  if (typeof window === "undefined") return;
  const next = slug.trim();
  if (!next) return;
  try {
    const slugs = [next, ...readViewedSlugs().filter((item) => item !== next)].slice(0, MAX_ITEMS);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slugs));
  } catch {
    /* private mode */
  }
}
