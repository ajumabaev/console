import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DeliveryAddressDetailsView } from "@/market/components/checkout/delivery-address-details-view";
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
    title: dictionaries[lang].deliveryDetailsTitle,
    robots: { index: false, follow: false },
    alternates: {
      canonical: `/${lang}/checkout/delivery/details`,
      languages: languageAlternates("/checkout/delivery/details"),
    },
  };
}

export default async function CheckoutDeliveryDetailsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <DeliveryAddressDetailsView />;
}