export type StorefrontTabId = "home" | "search" | "cart" | "orders";

export const STOREFRONT_TAB_PATHS: Record<StorefrontTabId, string> = {
  home: "/",
  search: "/search",
  cart: "/cart",
  orders: "/orders",
};

export function isPrimaryStorefrontTabPath(path: string): boolean {
  return (
    path === "/" ||
    path === "/search" ||
    path === "/cart" ||
    path === "/orders"
  );
}

/** Anything outside the four bottom tabs — use Next route `children`. */
export function isDeepStorefrontRoute(path: string): boolean {
  return !isPrimaryStorefrontTabPath(path);
}

export function storefrontTabFromPath(path: string): StorefrontTabId | null {
  switch (path) {
    case "/":
      return "home";
    case "/search":
      return "search";
    case "/cart":
      return "cart";
    case "/orders":
      return "orders";
    default:
      return null;
  }
}