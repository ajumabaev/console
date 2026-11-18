/**
 * Session URLs that already decoded (StarPay parity).
 * Keyed by /media path (or absolute URL) so card + PDP sizes share readiness.
 */

const readyKeys = new Set<string>();

/** Normalize to a stable key: /media path, or full URL without next optimizer params. */
export function mediaReadyKey(src: string | null | undefined): string | null {
  const raw = (src || "").trim();
  if (!raw) return null;
  if (raw.startsWith("/media")) return raw.split("?")[0] || raw;
  try {
    const url = new URL(raw, typeof window !== "undefined" ? window.location.origin : "http://local");
    if (url.pathname.startsWith("/_next/image")) {
      const inner = url.searchParams.get("url");
      if (inner) {
        const decoded = decodeURIComponent(inner);
        if (decoded.startsWith("/media")) return decoded.split("?")[0] || decoded;
        try {
          const media = new URL(decoded);
          if (media.pathname.startsWith("/media")) return media.pathname;
        } catch {
          /* keep decoded */
        }
        return decoded.split("?")[0] || decoded;
      }
    }
    if (url.pathname.startsWith("/media")) return url.pathname;
    return `${url.origin}${url.pathname}`;
  } catch {
    return raw.split("?")[0] || raw;
  }
}

export function markMediaReady(src: string | null | undefined): void {
  const key = mediaReadyKey(src);
  if (key) readyKeys.add(key);
}

export function isMediaReady(src: string | null | undefined): boolean {
  const key = mediaReadyKey(src);
  return Boolean(key && readyKeys.has(key));
}
