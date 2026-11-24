import { MarketShopShell } from "@/market/components/layout/market-shop-shell";
import { getPublicConfig } from "@/market/lib/api-server";
import { authFlagsFromConfig, fxRatesFromConfig } from "@/market/lib/catalog";
import { contactFromCopy } from "@/market/lib/contact";
import { isLocale } from "@/market/lib/i18n/locale";
import { resolvePaymentMethods } from "@/market/lib/payment-methods";
import { setActiveStoreSlug } from "@/market/lib/store-slug";

export default async function ShopLayout({
  children,
  search: _search,
  media,
  params,
}: {
  children: React.ReactNode;
  search: React.ReactNode;
  media: React.ReactNode;
  params: Promise<{ slug: string; lang: string }>;
}) {
  const { slug, lang } = await params;
  const storeSlug = slug.trim().toLowerCase();
  setActiveStoreSlug(storeSlug);
  const locale = isLocale(lang) ? lang : "en";
  const config = await getPublicConfig(locale, storeSlug);

  return (
    <MarketShopShell
      storeSlug={storeSlug}
      media={media}
      contact={contactFromCopy(config.copy)}
      copy={config.copy || {}}
      auth={authFlagsFromConfig(config)}
      defaultCurrency={(config.default_currency || "UZS").toUpperCase()}
      rates={fxRatesFromConfig(config)}
      telegramBotUsername={(config.telegram_bot_username || "").trim()}
      communityUrl={(config.community_url || "").trim()}
      maintenance={Boolean(config.maintenance)}
      paymentMethods={resolvePaymentMethods(config)}
      yandexMapsApiKey={(config.yandex_maps_api_key || "").trim()}
      yandexPlacesConfigured={Boolean(config.yandex_places_configured)}
    >
      {children}
    </MarketShopShell>
  );
}