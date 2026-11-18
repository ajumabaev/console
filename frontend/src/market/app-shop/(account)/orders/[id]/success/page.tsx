import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { OrderSuccessView } from "@/market/components/profile/order-success-view";
import { dictionaries, t as translate } from "@/market/lib/i18n";
import { isLocale } from "@/market/lib/i18n/locale";
import { loadOrder } from "@/market/lib/load-order";
import { languageAlternates } from "@/market/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}): Promise<Metadata> {
  const { lang, id } = await params;
  if (!isLocale(lang)) return {};
  const order = await loadOrder(lang, id);
  if (!order) return {};
  return {
    title: translate(dictionaries[lang], "orderSuccessTitle"),
    robots: { index: false, follow: false },
    alternates: {
      canonical: `/${lang}/orders/${id}/success`,
      languages: languageAlternates(`/orders/${id}/success`),
    },
  };
}

export default async function OrderSuccessPage({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}) {
  const { lang, id } = await params;
  if (!isLocale(lang) || !id.trim()) notFound();

  const order = await loadOrder(lang, id);
  if (!order) notFound();

  return <OrderSuccessView order={order} />;
}
