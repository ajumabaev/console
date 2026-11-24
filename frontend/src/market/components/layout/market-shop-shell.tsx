"use client";

import type { ReactNode } from "react";

import { AuthProvider } from "@/market/components/auth/auth-provider";
import { CartProvider } from "@/market/components/cart/cart-provider";
import { CurrencyCartSync } from "@/market/components/cart/currency-cart-sync";
import { DrawerProvider } from "@/market/components/drawers/drawer-provider";
import { LocaleProvider } from "@/market/components/locale-provider";
import { ChunkReloadOverlay } from "@/market/components/layout/chunk-reload-overlay";
import { MarketChunkRecovery } from "@/market/components/layout/market-chunk-recovery";
import { SiteShell } from "@/market/components/layout/site-shell";
import { StorefrontTabProvider } from "@/market/components/layout/storefront-tab-provider";
import { StorefrontViewport } from "@/market/components/layout/storefront-viewport";
import { SiteConfigLoader } from "@/market/components/site-config-loader";
import type { AuthFlags } from "@/market/components/site-config-provider";
import { SiteConfigProvider } from "@/market/components/site-config-provider";
import { StoreSlugProvider } from "@/market/components/store-slug-provider";
import { ToastProvider } from "@/market/components/toast/toast-provider";
import type { ContactChannels } from "@/market/lib/contact";
import type { FxRates } from "@/market/lib/format";
import type { PaymentMethodAvailability } from "@/market/lib/payment-methods";

export type MarketShopShellProps = {
  storeSlug: string;
  children: ReactNode;
  media?: React.ReactNode;
  contact: ContactChannels;
  copy: Record<string, string>;
  auth: AuthFlags;
  defaultCurrency: string;
  rates: FxRates;
  telegramBotUsername: string;
  communityUrl: string;
  maintenance: boolean;
  paymentMethods: PaymentMethodAvailability[];
  yandexMapsApiKey: string;
  yandexPlacesConfigured: boolean;
};

/**
 * Single client boundary — providers survive in-app navigations (NikoVella-style).
 * Server layout only passes fresh `children` + config props on RSC refresh.
 */
export function MarketShopShell({
  storeSlug,
  children,
  media,
  ...config
}: MarketShopShellProps) {
  return (
    <div className="market-root">
      <StoreSlugProvider slug={storeSlug}>
        <LocaleProvider>
          <SiteConfigProvider {...config}>
            <SiteConfigLoader />
            <MarketChunkRecovery />
            <ChunkReloadOverlay />
            <CartProvider>
              <AuthProvider>
                <CurrencyCartSync />
                <DrawerProvider>
                  <ToastProvider>
                    <StorefrontTabProvider>
                      <SiteShell media={media}>
                        <StorefrontViewport>{children}</StorefrontViewport>
                      </SiteShell>
                    </StorefrontTabProvider>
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