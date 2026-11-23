import { stripLocale } from "@/market/lib/i18n/locale";

/** Resolve AppHeader center title from pathname (StarPay parity). */
export function resolveAppHeaderTitle(pathname: string, t: Record<string, string>): string {
  const path = stripLocale(pathname);

  if (path === "/" || path === "") return t.brand || t.home;
  if (path === "/search") return t.search;
  if (path === "/cart") return t.cart;
  if (path === "/checkout/pickup/search") return t.pickupSearchTitle || t.search;
  if (path === "/checkout/pickup") return t.pickupSelectTitle || t.fulfillmentPickup;
  if (path === "/checkout/delivery/search") return t.deliverySearchTitle || t.search;
  if (path === "/checkout/delivery") return t.deliverySelectTitle || t.fulfillmentCourier;
  if (path === "/checkout/delivery/details") return t.deliveryDetailsTitle || t.deliverySelectTitle;
  if (path === "/checkout") return t.checkout;
  if (path === "/orders" || path.startsWith("/orders/")) {
    if (/^\/orders\/[^/]+\/success$/.test(path)) {
      return t.orderPlacedTitle || t.orderSuccessTitle || t.myOrders || t.orders;
    }
    if (/^\/orders\/[^/]+$/.test(path)) return t.orderDetail || t.myOrders || t.orders;
    return t.myOrders || t.orders;
  }
  if (path === "/profile" || path.startsWith("/profile/")) return t.profile;
  if (path === "/settings" || path.startsWith("/settings/")) return t.settings || t.profile;
  if (path.startsWith("/catalog/")) return t.catalog || t.shopByCategory;
  if (path === "/catalog") return t.catalog || t.shopByCategory;
  if (/^\/product\//.test(path)) return t.product || t.brand;
  if (path === "/faq") return t.footerFaq || t.brand;
  if (path === "/contact") return t.footerContact || t.brand;
  return t.brand || t.home;
}
