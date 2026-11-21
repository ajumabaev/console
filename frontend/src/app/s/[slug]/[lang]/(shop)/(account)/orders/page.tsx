import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { OrdersView } from "@/market/components/profile/orders-view";
import { dictionaries } from "@/market/lib/i18n";
import { isLocale } from "@/market/lib/i18n/locale";
import { languageAlternates } from "@/market/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; lang: string }>;
}): Promise<Metadata> {
  const { slug, lang } = await params;
  if (!isLocale(lang)) return {};
  const storeSlug = slug.trim().toLowerCase();
  return {
    title: dictionaries[lang].myOrders,
    robots: { index: false, follow: false },
    alternates: {
      canonical: `/s/${storeSlug}/${lang}/orders`,
      languages: languageAlternates("/orders"),
    },
  };
}

export default async function OrdersPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <OrdersView />;
}
