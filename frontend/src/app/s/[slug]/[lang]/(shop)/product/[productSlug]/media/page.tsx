import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { ProductMediaScreen } from "@/market/components/product/product-media-intercept";
import { dictionaries } from "@/market/lib/i18n";
import { isLocale } from "@/market/lib/i18n/locale";
import { loadProduct } from "@/market/lib/load-product";
import { productGallery } from "@/market/lib/product";
import { languageAlternates } from "@/market/lib/seo";
import { storefrontHref } from "@/market/lib/store-slug";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; lang: string; productSlug: string }>;
}): Promise<Metadata> {
  const { slug: storeSlug, lang, productSlug } = await params;
  if (!isLocale(lang)) return {};
  const data = await loadProduct(lang, productSlug);
  if (!data) return {};
  return {
    title: `${data.product.name} · ${dictionaries[lang].viewProductMedia}`,
    robots: { index: false, follow: false },
    alternates: {
      canonical: storefrontHref(storeSlug, lang, `/product/${productSlug}/media`),
      languages: languageAlternates(`/product/${productSlug}/media`),
    },
  };
}

/** Hard /product/[productSlug]/media — full-document lightbox. */
export default async function ProductMediaPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; lang: string; productSlug: string }>;
  searchParams: Promise<{ i?: string }>;
}) {
  const { slug: storeSlug, lang, productSlug } = await params;
  if (!isLocale(lang) || !productSlug.trim()) notFound();
  const data = await loadProduct(lang, productSlug);
  if (!data) notFound();
  const shots = productGallery(data.product);
  if (shots.length === 0) redirect(storefrontHref(storeSlug, lang, `/product/${productSlug}`));
  const i = Number.parseInt((await searchParams).i || "0", 10);

  return (
    <ProductMediaScreen
      slug={productSlug}
      shots={shots}
      initialIndex={Number.isFinite(i) ? i : 0}
    />
  );
}
