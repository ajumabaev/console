import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { ProductMediaScreen } from "@/market/components/product/product-media-intercept";
import { dictionaries } from "@/market/lib/i18n";
import { isLocale } from "@/market/lib/i18n/locale";
import { loadProduct } from "@/market/lib/load-product";
import { productGallery } from "@/market/lib/product";
import { languageAlternates } from "@/market/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLocale(lang)) return {};
  const data = await loadProduct(lang, slug);
  if (!data) return {};
  return {
    title: `${data.product.name} · ${dictionaries[lang].viewProductMedia}`,
    robots: { index: false, follow: false },
    alternates: {
      canonical: `/${lang}/product/${slug}/media`,
      languages: languageAlternates(`/product/${slug}/media`),
    },
  };
}

/** Hard /product/[slug]/media — full-document lightbox. */
export default async function ProductMediaPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string; slug: string }>;
  searchParams: Promise<{ i?: string }>;
}) {
  const { lang, slug } = await params;
  if (!isLocale(lang) || !slug.trim()) notFound();
  const data = await loadProduct(lang, slug);
  if (!data) notFound();
  const shots = productGallery(data.product);
  if (shots.length === 0) redirect(`/${lang}/product/${slug}`);
  const i = Number.parseInt((await searchParams).i || "0", 10);

  return <ProductMediaScreen slug={slug} shots={shots} initialIndex={Number.isFinite(i) ? i : 0} />;
}
