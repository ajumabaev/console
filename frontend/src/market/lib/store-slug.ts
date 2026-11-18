/**
 * Active public storefront slug for `/s/{slug}/…` routes.
 * Set from StoreSlugProvider (client) and shop layout (RSC).
 */

const STORE_SLUG_COOKIE = "storebox-store-slug";

let activeStoreSlug: string | null = null;

export function getStoreSlugCookieName(): string {
  return STORE_SLUG_COOKIE;
}

export function setActiveStoreSlug(slug: string | null | undefined): void {
  const next = (slug || "").trim().toLowerCase();
  activeStoreSlug = next || null;
}

export function getActiveStoreSlug(): string | null {
  if (activeStoreSlug) return activeStoreSlug;
  if (typeof document !== "undefined") {
    const fromPath = storeSlugFromPathname(window.location.pathname);
    if (fromPath) return fromPath;
    const match = document.cookie.match(
      new RegExp(`(?:^|; )${STORE_SLUG_COOKIE}=([^;]*)`),
    );
    if (match?.[1]) {
      try {
        return decodeURIComponent(match[1]).trim().toLowerCase() || null;
      } catch {
        return match[1].trim().toLowerCase() || null;
      }
    }
  }
  return null;
}

export function storeSlugFromPathname(pathname: string): string | null {
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] !== "s") return null;
  const slug = (parts[1] || "").trim().toLowerCase();
  if (!slug || slug.includes(".")) return null;
  return slug;
}

/** Absolute storefront href: `/s/{slug}/{locale}{path}`. */
export function storefrontHref(
  storeSlug: string,
  locale: string,
  path = "/",
): string {
  const slug = storeSlug.trim().toLowerCase();
  const bare = !path || path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  return `/s/${slug}/${locale}${bare}`;
}
