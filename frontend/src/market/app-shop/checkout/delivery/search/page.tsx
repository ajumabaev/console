import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DeliveryAddressSearchView } from "@/market/components/checkout/delivery-address-search-view";
import { dictionaries } from "@/market/lib/i18n";
import { isLocale } from "@/market/lib/i18n/locale";
import { languageAlternates } from "@/market/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return {
    title: dictionaries[lang].deliverySearchTitle,
    robots: { index: false, follow: false },
    alternates: {
      canonical: `/${lang}/checkout/delivery/search`,
      languages: languageAlternates("/checkout/delivery/search"),
    },
  };
}

export default async function CheckoutDeliverySearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  return <DeliveryAddressSearchView initialQuery={(sp.q || "").trim()} />;
}
