import { notFound } from "next/navigation";

import { ProductMediaIntercept } from "@/market/components/product/product-media-intercept";
import { isLocale } from "@/market/lib/i18n/locale";
import { loadProduct } from "@/market/lib/load-product";
import { productGallery } from "@/market/lib/product";

/** Soft navigation to /product/[productSlug]/media — overlay; PDP underneath stays alive. */
export default async function InterceptedProductMediaPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; lang: string; productSlug: string }>;
  searchParams: Promise<{ i?: string }>;
}) {
  const { lang, productSlug } = await params;
  if (!isLocale(lang) || !productSlug.trim()) notFound();
  const data = await loadProduct(lang, productSlug);
  if (!data) notFound();
  const shots = productGallery(data.product);
  if (shots.length === 0) notFound();
  const i = Number.parseInt((await searchParams).i || "0", 10);

  return <ProductMediaIntercept shots={shots} initialIndex={Number.isFinite(i) ? i : 0} />;
}
