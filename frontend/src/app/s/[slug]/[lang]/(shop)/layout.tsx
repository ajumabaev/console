import { CartProvider } from "@/market/components/cart/cart-provider";
import { CurrencyCartSync } from "@/market/components/cart/currency-cart-sync";
import { AuthProvider } from "@/market/components/auth/auth-provider";
import { DrawerProvider } from "@/market/components/drawers/drawer-provider";
import { LocaleProvider } from "@/market/components/locale-provider";
import { StoreSlugProvider } from "@/market/components/store-slug-provider";
import { ToastProvider } from "@/market/components/toast/toast-provider";
import { SiteConfigProvider } from "@/market/components/site-config-provider";
import { SiteShell } from "@/market/components/layout/site-shell";
import { getPublicConfig } from "@/market/lib/api-server";
import { authFlagsFromConfig, fxRatesFromConfig } from "@/market/lib/catalog";
import { contactFromCopy } from "@/market/lib/contact";
import { isLocale } from "@/market/lib/i18n/locale";
import { resolvePaymentMethods } from "@/market/lib/payment-methods";
import { setActiveStoreSlug } from "@/market/lib/store-slug";

/** Slug/locale vary per tenant — config on the server like NikoVella (stable soft-nav). */
export const dynamic = "force-dynamic";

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
    <div className="market-root">
      <StoreSlugProvider slug={storeSlug}>
        <LocaleProvider>
          <SiteConfigProvider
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
            <CartProvider>
              <AuthProvider>
                <CurrencyCartSync />
                <DrawerProvider>
                  <ToastProvider>
                    <SiteShell media={media}>{children}</SiteShell>
                  </ToastProvider>
                </DrawerProvider>
              </AuthProvider>
            </CartProvider>
          </SiteConfigProvider>
        </LocaleProvider>
      </StoreSlugProvider>
    </div>
  );
}
