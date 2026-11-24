import { getPublicConfig, serverFetchQuiet } from "@/market/lib/api-server";
import { CATALOG_PAGE_SIZE } from "@/market/lib/catalog-constants";
import { catalogProductsPath } from "@/market/lib/catalog-paths";
import type { CatalogNav, NavCategory, ProductList } from "@/market/lib/catalog";
import type { Locale } from "@/market/lib/i18n/locale";

export { CATALOG_PAGE_SIZE } from "@/market/lib/catalog-constants";
export { catalogProductsPath } from "@/market/lib/catalog-paths";

export type CatalogPageData = {
  categories: NavCategory[];
  products: ProductList;
  currency: string;
};

const EMPTY_NAV: CatalogNav = { categories: [], brands: [], collections: [] };
const EMPTY_LIST: ProductList = { items: [], page: 1, page_size: CATALOG_PAGE_SIZE, total: 0 };

export async function loadCatalog(locale: Locale, categorySlug: string | null): Promise<CatalogPageData> {
  const [config, nav, products] = await Promise.all([
    getPublicConfig(locale),
    serverFetchQuiet<CatalogNav>(`/catalog/nav`, locale, EMPTY_NAV),
    serverFetchQuiet<ProductList>(
      catalogProductsPath(1, CATALOG_PAGE_SIZE, categorySlug),
      locale,
      EMPTY_LIST,
    ),
  ]);

  return {
    categories: nav.categories,
    products,
    currency: config.default_currency || "USD",
  };
}