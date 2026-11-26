import type { ProductCard } from "@/market/lib/catalog";
import { getCurrentLocale } from "@/market/lib/locale-preference";

/**
 * In-memory list-card snapshots for instant PDP paint.
 *
 * Kept separate from the `product:detail:*` query cache on purpose: a card is only a partial
 * product, and writing it there would make `useCachedQuery` treat it as a fresh full detail.
 */
const MAX_PREVIEWS = 80;
const previews = new Map<string, ProductCard>();

function previewKey(locale: string, slug: string): string {
  return `${locale}:${slug.trim()}`;
}

export function rememberProductPreview(product: ProductCard, locale = getCurrentLocale()): void {
  const slug = product.slug?.trim();
  if (!slug) return;
  const key = previewKey(locale, slug);
  previews.delete(key);
  previews.set(key, product);
  if (previews.size > MAX_PREVIEWS) {
    const oldest = previews.keys().next().value;
    if (oldest !== undefined) previews.delete(oldest);
  }
}

export function peekProductPreview(locale: string, slug: string): ProductCard | undefined {
  return previews.get(previewKey(locale, slug));
}
