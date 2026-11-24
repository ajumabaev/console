import { getPublicConfig, serverFetchQuiet } from "@/market/lib/api-server";
import { CATALOG_PAGE_SIZE } from "@/market/lib/catalog-constants";
import type { CatalogNav, ProductList } from "@/market/lib/catalog";
import type { Locale } from "@/market/lib/i18n/locale";
import { MOST_DESIRED_COUNT } from "@/market/lib/search-constants";
import { searchProductsPath } from "@/market/lib/search-paths";
import type { SearchMeta, SearchPageData } from "@/market/lib/search-types";

export type { SearchSort, TrendingKey, SearchMeta, SearchPageData } from "@/market/lib/search-types";
export { TRENDING_KEYS, TRENDING_I18N } from "@/market/lib/search-types";
export { MOST_DESIRED_COUNT } from "@/market/lib/search-constants";
export { searchProductsPath } from "@/market/lib/search-paths";

const EMPTY_NAV: CatalogNav = { categories: [], brands: [], collections: [] };
const EMPTY_LIST: ProductList = { items: [], page: 1, page_size: CATALOG_PAGE_SIZE, total: 0 };
const EMPTY_META: SearchMeta = { trending: [], colors: [], sizes: [] };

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