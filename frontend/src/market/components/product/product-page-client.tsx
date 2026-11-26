"use client";

import { useCallback, useEffect } from "react";
import { notFound, useParams } from "next/navigation";

import { ProductDetailView } from "@/market/components/product/product-detail";
import { ProductPreviewView } from "@/market/components/product/product-preview-view";
import { QueryErrorView } from "@/market/components/ui/query-error-view";
import { ProductPageSkeleton } from "@/market/components/ui/skeleton";
import { apiFetch, ClientApiError } from "@/market/lib/api";
import type { ProductCard, ProductDetail } from "@/market/lib/catalog";
import { normalizeProductDetail } from "@/market/lib/money";
import { useCachedQuery } from "@/market/lib/hooks/use-cached-query";
import { RELATED_PAGE_SIZE } from "@/market/lib/product-constants";
import { productDetailCacheKey, productRelatedCacheKey } from "@/market/lib/prefetch-product";
import { peekProductPreview } from "@/market/lib/product-preview";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { useDisplayCurrency } from "@/market/lib/use-display-currency";

/**
 * SPA product page — paints from prefetch/query cache; skeleton only on real miss.
 */
export function ProductPageClient({ slug: slugProp }: { slug?: string }) {
  const params = useParams<{ slug?: string; productSlug?: string }>();
  const slug = (slugProp || params?.productSlug || params?.slug || "").trim();
  const { locale } = useClientLocale();
  const { currency } = useDisplayCurrency();

  const productKey = slug ? productDetailCacheKey(locale, slug) : null;
  const relatedKey = slug ? productRelatedCacheKey(locale, slug) : null;

  const productFetcher = useCallback(() => {
    if (!slug) return Promise.reject(new Error("missing slug"));
    return apiFetch<ProductDetail>(`/catalog/products/${encodeURIComponent(slug)}`).then(
      normalizeProductDetail,
    );
  }, [slug]);

  const relatedFetcher = useCallback(async () => {
    if (!slug) return [] as ProductCard[];
    const data = await apiFetch<{ items: ProductCard[] }>(
      `/catalog/products/${encodeURIComponent(slug)}/related?limit=${RELATED_PAGE_SIZE}`,
    );
    return (data.items ?? []).filter((item) => item.slug !== slug).slice(0, RELATED_PAGE_SIZE);
  }, [slug]);

  const {
    data: product,
    loading,
    error,
    reload,
  } = useCachedQuery<ProductDetail>(productKey, productFetcher, {
    staleMs: 60_000,
    enabled: Boolean(slug),
  });

  const { data: recommended } = useCachedQuery<ProductCard[]>(relatedKey, relatedFetcher, {
    staleMs: 30_000,
    enabled: Boolean(slug && product),
  });

  useEffect(() => {
    if (!slug) return;
    if (!error) return;
    if (error instanceof ClientApiError && error.status === 404) {
      notFound();
    }
  }, [error, slug]);

  if (!slug) {
    return <ProductPageSkeleton />;
  }

  if (loading && !product) {
    // Opened from a list card: paint cover/price/title now, skeleton only for the rest.
    const preview = peekProductPreview(locale, slug);
    return preview ? <ProductPreviewView card={preview} /> : <ProductPageSkeleton />;
  }

  if (!product) {
    if (error) {
      return (
        <QueryErrorView
          error={error}
          onRetry={() => {
            void reload();
          }}
        />
      );
    }
    return <ProductPageSkeleton />;
  }

  return (
    <ProductDetailView
      product={product}
      currency={currency}
      recommended={recommended ?? []}
    />
  );
}
