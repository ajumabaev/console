/**
 * Store library / R2 CDN URLs with pre-generated variants (backend) or CF Image Resizing fallback.
 */

import { isStoreMediaPath } from "@/market/lib/media-optimizer";

const MEDIA_CDN_HOST = (process.env.NEXT_PUBLIC_MEDIA_CDN_HOST || "")
  .trim()
  .replace(/^https?:\/\//, "")
  .split("/")[0]
  .toLowerCase();

export const MEDIA_WIDTH = {
  thumb: 96,
  cart: 192,
  card: 384,
  pdp: 1080,
} as const;

export type MediaSizePreset = keyof typeof MEDIA_WIDTH;

export type MediaVariants = Record<string, string>;

function isLibraryPathname(pathname: string): boolean {
  const p = (pathname || "").trim();
  return p.startsWith("/library/") || p.startsWith("/media/library/");
}

/** Stable object id for caches — strips optimizer / resize segments. */
export function storeMediaObjectKey(src: string | null | undefined): string | null {
  const raw = (src || "").trim();
  if (!raw) return null;
  if (raw.startsWith("/media") || raw.startsWith("/library/")) {
    return raw.split("?")[0] || raw;
  }
  try {
    const url = new URL(raw);
    let path = url.pathname;
    if (path.includes("/cdn-cgi/image/")) {
      const idx = path.indexOf("/library/");
      path = idx >= 0 ? path.slice(idx) : path.replace(/^\/cdn-cgi\/image\/[^/]+/, "");
    }
    const variantStem = path.match(/^(.+)_w\d+\.webp$/i);
    if (variantStem) {
      path = variantStem[1];
    }
    if (isLibraryPathname(path) || path.startsWith("/media")) {
      return `${url.origin}${path.split("?")[0]}`;
    }
    if (MEDIA_CDN_HOST && url.hostname.toLowerCase() === MEDIA_CDN_HOST) {
      return `${url.origin}${path.split("?")[0]}`;
    }
    return `${url.origin}${path}`;
  } catch {
    return raw.split("?")[0] || raw;
  }
}

function closestVariantUrl(variants: MediaVariants, width: number): string | null {
  const entries = Object.entries(variants)
    .map(([k, v]) => ({ w: Number(k), url: (v || "").trim() }))
    .filter((e) => e.url && Number.isFinite(e.w) && e.w > 0)
    .sort((a, b) => a.w - b.w);
  if (!entries.length) return null;
  const exact = entries.find((e) => e.w === width);
  if (exact) return exact.url;
  const up = entries.find((e) => e.w >= width);
  return (up || entries[entries.length - 1]).url;
}

/** Cloudflare Image Resizing when derivatives are missing (legacy masters). */
export function cloudflareResizeUrl(
  canonicalUrl: string,
  opts: { width: number; quality?: number },
): string {
  const trimmed = (canonicalUrl || "").trim();
  if (!trimmed || !isStoreMediaPath(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.pathname.includes("/cdn-cgi/image/")) return trimmed;
    const q = Math.min(92, Math.max(60, opts.quality ?? 75));
    const params = `width=${opts.width},quality=${q},format=auto,fit=scale-down`;
    const path = url.pathname.startsWith("/") ? url.pathname : `/${url.pathname}`;
    return `${url.origin}/cdn-cgi/image/${params}${path}`;
  } catch {
    return trimmed;
  }
}

export function pickStoreMediaUrl(
  canonicalUrl: string,
  variants: MediaVariants | undefined,
  width: number,
  quality = 75,
): string {
  const base = (canonicalUrl || "").trim();
  if (!base) return "";
  const variant = variants ? closestVariantUrl(variants, width) : null;
  if (variant) return variant;
  if (isStoreMediaPath(base)) return cloudflareResizeUrl(base, { width, quality });
  return base;
}

export type MediaLike =
  | string
  | null
  | undefined
  | {
      url?: string | null;
      variants?: MediaVariants | null;
    };

export function mediaDisplayUrl(
  media: MediaLike,
  preset: MediaSizePreset,
  quality?: number,
): string {
  if (!media) return "";
  const width = MEDIA_WIDTH[preset];
  if (typeof media === "string") {
    return pickStoreMediaUrl(media, undefined, width, quality);
  }
  const url = (media.url || "").trim();
  if (!url) return "";
  const variants = media.variants ?? undefined;
  return pickStoreMediaUrl(url, variants, width, quality);
}