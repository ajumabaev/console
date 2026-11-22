import { CartProvider } from "@/market/components/cart/cart-provider";
import { CurrencyCartSync } from "@/market/components/cart/currency-cart-sync";
import { AuthProvider } from "@/market/components/auth/auth-provider";
import { DrawerProvider } from "@/market/components/drawers/drawer-provider";
import { LocaleProvider } from "@/market/components/locale-provider";
import { StoreSlugProvider } from "@/market/components/store-slug-provider";
import { ToastProvider } from "@/market/components/toast/toast-provider";
import { SiteConfigLoader } from "@/market/components/site-config-loader";
import { SiteConfigProvider } from "@/market/components/site-config-provider";
import { SiteShell } from "@/market/components/layout/site-shell";
import { setActiveStoreSlug } from "@/market/lib/store-slug";

/** Slug/locale vary per tenant; store config loads on the client (lighter RSC soft-nav). */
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

  return (
    <div className="market-root">
      <StoreSlugProvider slug={storeSlug}>
        <LocaleProvider>
          <SiteConfigProvider>
            <SiteConfigLoader />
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
