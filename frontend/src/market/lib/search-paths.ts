import type { SearchSort } from "@/market/lib/search-types";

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
  if (sort && sort !== "newest") params.set("sort", sort);
  if (category) params.set("category", category);
  if (color) params.set("color", color);
  if (size) params.set("size", size);
  if (inStock) params.set("in_stock", "true");
  return `/catalog/products?${params.toString()}`;
}