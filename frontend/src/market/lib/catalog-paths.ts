import { CATALOG_PAGE_SIZE } from "@/market/lib/catalog-constants";

export { CATALOG_PAGE_SIZE };

export function catalogProductsPath(page: number, pageSize: number, categorySlug?: string | null) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  if (categorySlug) params.set("category", categorySlug);
  return `/catalog/products?${params.toString()}`;
}