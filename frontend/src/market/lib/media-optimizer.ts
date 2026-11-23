/**
 * Normalize a media URL for Next.js `<Image>` / `/_next/image`.
 * - `/media/...` (and absolute same-path) → relative path (rewrite to backend)
 * - other http(s) → full URL (requires `images.remotePatterns`)
 */
const MEDIA_CDN_HOST = (process.env.NEXT_PUBLIC_MEDIA_CDN_HOST || "")
  .trim()
  .replace(/^https?:\/\//, "")
  .split("/")[0]
  .toLowerCase();

/** R2 / VPS library keys always use this prefix in the public URL path. */
function isLibraryMediaPathname(pathname: string): boolean {
  const path = (pathname || "").trim();
  return path.startsWith("/library/") || path.startsWith("/media/library/");
}

/** Merchant uploads (VPS /media or R2 CDN) — skip Next `/_next/image` (TG WebView). */
export function isStoreMediaPath(src: string): boolean {
  const trimmed = (src || "").trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/media")) return true;
  if (trimmed.startsWith("/library/")) return true;
  try {
    const url = new URL(trimmed);
    if (isLibraryMediaPathname(url.pathname)) return true;
    if (url.pathname.startsWith("/media")) return true;
    if (MEDIA_CDN_HOST && url.hostname.toLowerCase() === MEDIA_CDN_HOST) return true;
  } catch {
    return false;
  }
  return false;
}

export function toOptimizerSrc(src: string): string | null {
  const trimmed = (src || "").trim();
  if (!trimmed) return null;
  if (isStoreMediaPath(trimmed)) return null;
  if (trimmed.startsWith("/")) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}
