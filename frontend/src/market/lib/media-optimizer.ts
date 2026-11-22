/**
 * Normalize a media URL for Next.js `<Image>` / `/_next/image`.
 * - `/media/...` (and absolute same-path) → relative path (rewrite to backend)
 * - other http(s) → full URL (requires `images.remotePatterns`)
 */
/** Merchant uploads served from Django — skip Next `/_next/image` (optimizer 400 in TG WebView). */
export function isStoreMediaPath(src: string): boolean {
  const trimmed = (src || "").trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/media")) return true;
  try {
    const url = new URL(trimmed);
    return url.pathname.startsWith("/media");
  } catch {
    return false;
  }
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
