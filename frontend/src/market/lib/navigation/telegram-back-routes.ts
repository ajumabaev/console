export type BackRouteEntry =
  | { pattern: string; mode: "target"; target: string }
  /** Goes back in history, but falls back to `fallback` when there is nothing to go back to. */
  | {
      pattern: string;
      mode: "history";
      fallback: string;
      /** If history lands here (stale checkout/cart), exit via `fallback` instead. */
      blockBackPrefixes?: readonly string[];
    };

/**
 * Routes where Telegram native BackButton is shown.
 * Copied from NikoVella + StoreBox delivery map/search.
 * Order matters: more specific patterns first (find() returns the first match).
 *
 * Primary bottom tabs (/, /cart, /orders) stay hidden — Telegram back would
 * fight tab navigation. Search keeps history back (often opened mid-flow).
 * Nested / deep screens get an explicit exit.
 */
export const TELEGRAM_BACK_ROUTES: BackRouteEntry[] = [
  // Product media overlay → PDP (or history when opened from gallery nav)
  { pattern: "/product/:slug/media", mode: "history", fallback: "/product/:slug" },
  { pattern: "/product/:slug", mode: "history", fallback: "/" },

  // Catalog category pages — no Telegram back (chips / home tab handle exit)
  // Search tab — history when opened from elsewhere; else home
  {
    pattern: "/search",
    mode: "history",
    fallback: "/",
    blockBackPrefixes: ["/checkout", "/cart"],
  },

  // Cart flow (more specific checkout/* before /checkout — startsWith match)
  { pattern: "/checkout/pickup/search", mode: "history", fallback: "/checkout/pickup" },
  { pattern: "/checkout/pickup", mode: "target", target: "/checkout" },
  { pattern: "/checkout/delivery/search", mode: "history", fallback: "/checkout/delivery" },
  { pattern: "/checkout/delivery", mode: "target", target: "/checkout" },
  { pattern: "/checkout", mode: "target", target: "/cart" },

  // Orders (list is a tab — no back; detail / success exit to list)
  { pattern: "/orders/:id/success", mode: "target", target: "/orders" },
  { pattern: "/orders/:id", mode: "target", target: "/orders" },

  // Account / profile nest
  { pattern: "/profile/orders/:id", mode: "history", fallback: "/profile/orders" },
  { pattern: "/profile/orders", mode: "target", target: "/profile" },
  { pattern: "/profile/settings", mode: "target", target: "/profile" },
  { pattern: "/profile/edit", mode: "target", target: "/profile" },
  { pattern: "/settings", mode: "target", target: "/profile" },
  { pattern: "/profile", mode: "target", target: "/" },

  // Static / info pages (no bottom nav on legal — back is the main exit)
  { pattern: "/about", mode: "target", target: "/" },
  { pattern: "/contact", mode: "target", target: "/" },
  { pattern: "/faq", mode: "target", target: "/" },
  { pattern: "/terms", mode: "target", target: "/" },
  { pattern: "/privacy", mode: "target", target: "/" },
  { pattern: "/cookies", mode: "target", target: "/" },
];

/** Replace `:param` tokens in a template using values matched from `pathname` via `pattern`. */
export function resolveRouteParams(template: string, pathname: string, pattern: string): string {
  const routeParts = pattern.split("/");
  const locationParts = pathname.split("/");
  let result = template;
  for (let i = 0; i < routeParts.length; i++) {
    const part = routeParts[i];
    if (part?.startsWith(":")) {
      result = result.split(part).join(locationParts[i] ?? "");
    }
  }
  return result;
}

export function matchBackRoute(pathname: string, pattern: string): boolean {
  if (pattern.includes(":")) {
    const routeParts = pattern.split("/");
    const locationParts = pathname.split("/");
    if (routeParts.length !== locationParts.length) return false;
    return routeParts.every((part, index) => part.startsWith(":") || part === locationParts[index]);
  }
  return pathname === pattern || pathname.startsWith(`${pattern}/`);
}

export function findBackRoute(pathname: string): BackRouteEntry | undefined {
  return TELEGRAM_BACK_ROUTES.find(({ pattern }) => matchBackRoute(pathname, pattern));
}
