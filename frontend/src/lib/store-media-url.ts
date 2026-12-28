/**
 * Store library / R2 CDN URLs with pre-generated variants (backend) or CF Image Resizing fallback.
 */

function isStoreMediaPath(src: string): boolean {
  const path = src.trim();
  return path.startsWith("/library/") || path.startsWith("/media/");
}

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

/** `/library/a/b/uuid_w384.webp` and `/library/a/b/uuid.jpg` → `/library/a/b/uuid`. */
function objectStem(path: string): string {
  const variant = path.match(/^(.+)_w\d+\.webp$/i);
  if (variant) return variant[1];
  return path.replace(/\.[a-z0-9]{2,5}$/i, "");
}

/**
 * Stable object id for caches — strips optimizer / resize segments and the size suffix,
 * so master, `_wN.webp` variants and `cdn-cgi` URLs share one readiness key.
 */
export function storeMediaObjectKey(src: string | null | undefined): string | null {
  const raw = (src || "").trim();
  if (!raw) return null;
  if (raw.startsWith("/media") || raw.startsWith("/library/")) {
    return objectStem(raw.split("?")[0] || raw);
  }
  try {
    const url = new URL(raw);
    let path = url.pathname;
    if (path.includes("/cdn-cgi/image/")) {
      const idx = path.indexOf("/library/");
      path = idx >= 0 ? path.slice(idx) : path.replace(/^\/cdn-cgi\/image\/[^/]+/, "");
    }
    const storeHost = Boolean(MEDIA_CDN_HOST) && url.hostname.toLowerCase() === MEDIA_CDN_HOST;
    if (storeHost || isLibraryPathname(path) || path.startsWith("/media")) {
      return `${url.origin}${objectStem(path)}`;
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

/** Only when Image Resizing is enabled on the media zone — otherwise `/cdn-cgi/image` 404s. */
const CF_RESIZE_ENABLED = (process.env.NEXT_PUBLIC_MEDIA_CF_RESIZE || "").trim() === "1";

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

/**
 * Ordered sources to try for one bitmap: pre-sized variant → CF resize (opt-in) → master.
 * `<img onError>` walks this list so a missing derivative never shows a broken image.
 */
export function storeMediaCandidates(
  canonicalUrl: string,
  variants: MediaVariants | null | undefined,
  width: number,
  quality = 75,
): string[] {
  const base = (canonicalUrl || "").trim();
  if (!base) return [];
  const out: string[] = [];
  const push = (url: string | null | undefined) => {
    const next = (url || "").trim();
    if (next && !out.includes(next)) out.push(next);
  };
  if (variants) push(closestVariantUrl(variants, width));
  if (CF_RESIZE_ENABLED && isStoreMediaPath(base)) {
    push(cloudflareResizeUrl(base, { width, quality }));
  }
  push(base);
  return out;
}

export function pickStoreMediaUrl(
  canonicalUrl: string,
  variants: MediaVariants | null | undefined,
  width: number,
  quality = 75,
): string {
  return storeMediaCandidates(canonicalUrl, variants, width, quality)[0] || "";
}

export type MediaLike =
  | string
  | null
  | undefined
  | {
      url?: string | null;
      variants?: MediaVariants | null;
    };

export function mediaDisplayCandidates(
  media: MediaLike,
  preset: MediaSizePreset,
  quality?: number,
): string[] {
  if (!media) return [];
  const width = MEDIA_WIDTH[preset];
  if (typeof media === "string") return storeMediaCandidates(media, undefined, width, quality);
  return storeMediaCandidates(media.url || "", media.variants, width, quality);
}

export function mediaDisplayUrl(
  media: MediaLike,
  preset: MediaSizePreset,
  quality?: number,
): string {
  return mediaDisplayCandidates(media, preset, quality)[0] || "";
}