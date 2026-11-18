import { getPublicConfig, serverFetchQuiet } from "@/market/lib/api-server";
import type { CatalogNav, NavCategory, ProductList } from "@/market/lib/catalog";
import type { Locale } from "@/market/lib/i18n/locale";
import { CATALOG_PAGE_SIZE } from "@/market/lib/load-catalog";

export type SearchSort = "recommended" | "newest" | "price_asc" | "price_desc";

export const TRENDING_KEYS = ["wallet", "speedy", "neverfull", "pochette", "crossbody"] as const;
export type TrendingKey = (typeof TRENDING_KEYS)[number];

export const TRENDING_I18N: Record<TrendingKey, { label: string; prompt: string }> = {
  wallet: { label: "trendWallet", prompt: "searchRecWallet" },
  speedy: { label: "trendSpeedy", prompt: "searchRecSpeedy" },
  neverfull: { label: "trendNeverfull", prompt: "searchRecNeverfull" },
  pochette: { label: "trendPochette", prompt: "searchRecPochette" },
  crossbody: { label: "trendCrossbody", prompt: "searchRecCrossbody" },
};
export const MOST_DESIRED_COUNT = 6;

export type SearchMeta = {
  trending: string[];
  colors: string[];
  /** Display names for color values (hex → "Gold", etc.). */
  color_labels?: Record<string, string>;
  sizes: string[];
  options?: Record<string, string[]>;
};

export type SearchPageData = {
  categories: NavCategory[];
  products: ProductList;
  meta: SearchMeta;
  currency: string;
};

const EMPTY_NAV: CatalogNav = { categories: [], brands: [], collections: [] };
const EMPTY_LIST: ProductList = { items: [], page: 1, page_size: CATALOG_PAGE_SIZE, total: 0 };
const EMPTY_META: SearchMeta = { trending: [], colors: [], sizes: [] };

export function searchProductsPath({
  page,
  pageSize,
  q,
  sort,
  category,
  color,
  size,
  inStock,
}: {
  page: number;
  pageSize: number;
  q?: string;
  sort?: SearchSort;
  category?: string;
  color?: string;
  size?: string;
  inStock?: boolean;
}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  if (q) params.set("q", q);
  if (sort && sort !== "recommended") params.set("sort", sort);
  if (category) params.set("category", category);
  if (color) params.set("color", color);
  if (size) params.set("size", size);
  if (inStock) params.set("in_stock", "true");
  return `/catalog/products?${params.toString()}`;
}

export async function loadSearch(locale: Locale, q = ""): Promise<SearchPageData> {
  const [config, nav, products, meta] = await Promise.all([
    getPublicConfig(locale),
    serverFetchQuiet<CatalogNav>(`/catalog/nav`, locale, EMPTY_NAV),
    serverFetchQuiet<ProductList>(
      searchProductsPath({
        page: 1,
        pageSize: q ? CATALOG_PAGE_SIZE : MOST_DESIRED_COUNT,
        q: q || undefined,
      }),
      locale,
      EMPTY_LIST,
    ),
    serverFetchQuiet<SearchMeta>(`/catalog/search-meta`, locale, EMPTY_META),
  ]);

  return {
    categories: nav.categories,
    products,
    meta,
    currency: config.default_currency || "USD",
  };
}
