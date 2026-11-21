/**
 * Normalize a media URL for Next.js `<Image>` / `/_next/image`.
 * - `/media/...` (and absolute same-path) → relative path (rewrite to backend)
 * - other http(s) → full URL (requires `images.remotePatterns`)
 */
export function toOptimizerSrc(src: string): string | null {
  const trimmed = (src || "").trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/")) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.pathname.startsWith("/media")) {
      return `${url.pathname}${url.search}`;
    }
    if (url.protocol === "http:" || url.protocol === "https:") {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}
