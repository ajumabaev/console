import { getPublicConfig, serverFetch, serverFetchQuiet } from "@/market/lib/api-server";
import type { ProductCard, ProductDetail, ProductList } from "@/market/lib/catalog";
import type { Locale } from "@/market/lib/i18n/locale";

import { RELATED_PAGE_SIZE } from "@/market/lib/product-constants";

const EMPTY_RELATED: ProductList = { items: [], page: 1, page_size: 4, total: 0 };
export { RELATED_PAGE_SIZE };

export type ProductPageData = {
  product: ProductDetail;
  currency: string;
  recommended: ProductCard[];
};

export async function loadProduct(locale: Locale, slug: string): Promise<ProductPageData | null> {
  try {
    const [config, product, related] = await Promise.all([
      getPublicConfig(locale),
      serverFetch<ProductDetail>(`/catalog/products/${encodeURIComponent(slug)}`, locale),
      serverFetchQuiet<{ items: ProductCard[] }>(
        `/catalog/products/${encodeURIComponent(slug)}/related?limit=${RELATED_PAGE_SIZE}`,
        locale,
        EMPTY_RELATED,
      ),
    ]);
    if (!product?.slug) return null;

    return {
      product,
      currency: config.default_currency || "USD",
      recommended: (related.items ?? []).filter((item) => item.slug !== product.slug).slice(0, RELATED_PAGE_SIZE),
    };
  } catch {
    return null;
  }
}
