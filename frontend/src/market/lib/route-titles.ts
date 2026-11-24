import { stripLocale } from "@/market/lib/i18n/locale";

/** Resolve AppHeader center title; `null` = hide header (no brand fallback). */
export function resolveAppHeaderTitle(
  pathname: string,
  t: Record<string, string>,
): string | null {
  const path = stripLocale(pathname);

  if (path === "/checkout/pickup/search") return t.pickupSearchTitle || t.search || null;
  if (path === "/checkout/pickup") return t.pickupSelectTitle || t.fulfillmentPickup || null;
  if (path === "/checkout/delivery/search") return t.deliverySearchTitle || t.search || null;
  if (path === "/checkout/delivery") return t.deliverySelectTitle || t.fulfillmentCourier || null;
  if (path === "/checkout/delivery/details") {
    return t.deliveryDetailsTitle || t.deliverySelectTitle || null;
  }
  if (path === "/checkout/card") return t.cardTransferTitle || t.checkoutPageTitle || t.checkout || null;
  if (path === "/checkout") return t.checkoutPageTitle || t.checkout || null;

  if (path === "/cart") return t.cart || null;

  if (path === "/orders" || path.startsWith("/orders/")) {
    if (/^\/orders\/[^/]+\/success$/.test(path)) {
      return t.orderPlacedTitle || t.orderSuccessTitle || t.myOrders || t.orders || null;
    }
    if (/^\/orders\/[^/]+$/.test(path)) {
      return t.orderDetail || t.myOrders || t.orders || null;
    }
    return t.myOrders || t.orders || null;
  }

  if (path === "/profile" || path.startsWith("/profile/")) return t.profile || null;
  if (path === "/settings" || path.startsWith("/settings/")) return t.settings || t.profile || null;

  if (path === "/faq") return t.footerFaq || null;
  if (path === "/contact") return t.footerContact || null;
  if (path === "/about") return t.aboutTitle || null;
  if (path === "/terms") return t.termsOfUse || null;
  if (path === "/privacy") return t.privacyPolicy || null;
  if (path === "/cookies") return t.cookies || null;

  // Home, search, cart, catalog, product — title handled by shop chrome (no AppHeader).
  return null;
}