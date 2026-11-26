import { HOME_CATEGORY_SLUGS, type CatalogNav, type ProductList } from "@/market/lib/catalog";
import { getActiveAccountId } from "@/market/lib/account-local-state";
import { browserApiPath } from "@/market/lib/api-path";
import { CATALOG_PAGE_SIZE } from "@/market/lib/catalog-constants";
import { fetchOrders, type Order } from "@/market/lib/orders";
import { fetchQueryCache, writeQueryCache } from "@/market/lib/query-cache";
import { MOST_DESIRED_COUNT } from "@/market/lib/search-constants";
import type { SearchMeta } from "@/market/lib/search-types";
import { isEmbeddedMobileWebView } from "@/market/lib/mobile-webview";
import { getActiveStoreSlug } from "@/market/lib/store-slug";

type WarmOpts = {
  /** Prefetch category product pages after nav is known. */
  onCategories?: (slugs: string[]) => void;
  userId?: number | null;
  /** TG mobile — only home + nav; defer category/search/orders warm. */
  light?: boolean;
};

export type WarmRouteOpts = {
  locale?: string;
  userId?: number | null;
};

function catalogListKey(locale: string, slug: string | null) {
  return `catalog:products:${locale}:${slug || "all"}`;
}

function headersFor(locale: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": locale,
    "X-Locale": locale,
  };
  const storeSlug = getActiveStoreSlug();
  if (storeSlug) headers["X-Store-Slug"] = storeSlug;
  try {
    const initData = (window.Telegram?.WebApp?.initData || "").trim();
    if (initData) headers["X-Telegram-Init-Data"] = initData;
  } catch {
    /* ignore */
  }
  return headers;
}

async function getJson<T>(path: string, locale: string): Promise<T> {
  const res = await fetch(browserApiPath(path), {
    headers: headersFor(locale),
    credentials: "same-origin",
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json() as Promise<T>;
}

async function seedList(locale: string, key: string, path: string) {
  return fetchQueryCache(key, async () => {
    const list = await getJson<ProductList>(path, locale);
    return {
      items: list.items ?? [],
      total: Number(list.total) || 0,
      page: list.page || 1,
    };
  });
}

function warmNavAndHome(locale: string) {
  return Promise.allSettled([
    fetchQueryCache(`nav:${locale}`, () => getJson<CatalogNav>(`/api/catalog/nav`, locale)),
    seedList(locale, catalogListKey(locale, null), `/api/catalog/products?page=1&page_size=${CATALOG_PAGE_SIZE}`),
  ]);
}

function warmSearch(locale: string) {
  return Promise.allSettled([
    fetchQueryCache(`nav:${locale}`, () => getJson<CatalogNav>(`/api/catalog/nav`, locale)),
    fetchQueryCache(`search:meta:${locale}`, () => getJson<SearchMeta>(`/api/catalog/search-meta`, locale)),
    seedList(
      locale,
      `search:${locale}:newest`,
      `/api/catalog/products?page=1&page_size=${MOST_DESIRED_COUNT}`,
    ),
  ]);
}

function warmOrders(accountId: string | null) {
  if (!accountId) return Promise.resolve();
  return Promise.allSettled([
    fetchQueryCache(`orders:${accountId}:active`, async () => {
      const data = await fetchOrders({ page: 1, pageSize: 10, scope: "active" });
      return { items: data.items ?? [], total: Number(data.total) || 0, page: 1 };
    }),
    fetchQueryCache(`orders:${accountId}:all`, async () => {
      const data = await fetchOrders({ page: 1, pageSize: 10, scope: "all" });
      return { items: data.items ?? [], total: Number(data.total) || 0, page: 1 };
    }),
  ]);
}

/** Warm high-traffic public API payloads into the client query cache. */
export async function warmAppData(locale: string, opts?: WarmOpts) {
  if (typeof window === "undefined") return;

  const light = opts?.light ?? isEmbeddedMobileWebView();

  const [navResult] = await warmNavAndHome(locale);

  if (light) {
    // Light mode: one request group at a time, but start soon — orders/search tabs must not
    // wait for a long idle or the first tap shows a skeleton.
    const deferSecondary = () => {
      void warmOrders(opts?.userId != null ? String(opts.userId) : getActiveAccountId()).then(() =>
        warmSearch(locale),
      );
    };
    const ric = window.requestIdleCallback?.bind(window);
    if (ric) ric(deferSecondary, { timeout: 1500 });
    else window.setTimeout(deferSecondary, 800);
    return;
  }

  const nav = navResult.status === "fulfilled" ? navResult.value : null;
  const fromNav = (nav?.categories ?? []).map((c) => c.slug).filter(Boolean);
  const priority = [
    ...HOME_CATEGORY_SLUGS.filter((slug) => fromNav.includes(slug)),
    ...fromNav.filter((slug) => !(HOME_CATEGORY_SLUGS as readonly string[]).includes(slug)),
  ].slice(0, 4);

  opts?.onCategories?.(priority);

  if (priority.length) {
    await Promise.allSettled(
      priority.map((slug) =>
        seedList(
          locale,
          catalogListKey(locale, slug),
          `/api/catalog/products?page=1&page_size=${CATALOG_PAGE_SIZE}&category=${encodeURIComponent(slug)}`,
        ),
      ),
    );
  }

  // Nearby tabs — idle-safe, never blocks boot.
  void warmSearch(locale);
  void warmOrders(opts?.userId != null ? String(opts.userId) : getActiveAccountId());
}

/**
 * Idle/hover prefetch for a primary shop route (API payloads, not just JS).
 * Mirrors StarPay warmRouteData — soft-nav paints from cache instead of skeleton spam.
 */
export function warmRouteData(href: string, opts: WarmRouteOpts = {}): void {
  if (typeof window === "undefined") return;
  if (isEmbeddedMobileWebView()) return;
  const locale = (opts.locale || "en").slice(0, 2);
  const path = href.split("?")[0].replace(/\/$/, "") || "/";
  const bare = path.replace(/^\/[a-z]{2}(?=\/|$)/, "") || "/";

  const run = (fn: () => Promise<unknown>) => {
    void fn().catch(() => undefined);
  };

  if (bare === "/" || bare === "") {
    run(() => warmNavAndHome(locale));
    return;
  }
  if (bare === "/catalog" || bare.startsWith("/catalog/")) {
    const slug = bare.startsWith("/catalog/") ? bare.slice("/catalog/".length).split("/")[0] : null;
    run(async () => {
      await fetchQueryCache(`nav:${locale}`, () => getJson<CatalogNav>(`/api/catalog/nav`, locale));
      if (slug) {
        await seedList(
          locale,
          catalogListKey(locale, slug),
          `/api/catalog/products?page=1&page_size=${CATALOG_PAGE_SIZE}&category=${encodeURIComponent(slug)}`,
        );
      } else {
        await seedList(
          locale,
          catalogListKey(locale, null),
          `/api/catalog/products?page=1&page_size=${CATALOG_PAGE_SIZE}`,
        );
      }
    });
    return;
  }
  if (bare === "/search") {
    run(() => warmSearch(locale));
    return;
  }
  if (bare === "/orders" || bare.startsWith("/orders/")) {
    const accountId = opts.userId != null ? String(opts.userId) : getActiveAccountId();
    run(() => warmOrders(accountId));
    return;
  }
  if (bare === "/cart" || bare === "/checkout" || bare.startsWith("/checkout/")) {
    // Cart lives in CartProvider memory/local cache — nothing public to warm.
    return;
  }
  if (bare === "/profile" || bare === "/settings" || bare.startsWith("/profile/")) {
    return;
  }
}

/** Seed order detail cache from a list row for instant order detail soft-nav. */
export function seedOrderDetailCache(order: Order): void {
  if (!order?.id) return;
  const subtotal = order.subtotal?.trim();
  if (!subtotal) return;
  writeQueryCache(`order:detail:${order.id}`, order);
}

export function seedCatalogPageCache(locale: string, page: number, payload: unknown) {
  writeQueryCache(`catalog:p${page}:${locale}`, payload);
}
