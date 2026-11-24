/** During place-order → payment → success: avoid cart tab flashes and empty-cart redirects. */
const LOCK_KEY = "storebox:checkout-flow-lock";
const LOCK_TTL_MS = 30 * 60 * 1000;

let checkoutFlowLock = false;

function readLockFromSession(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = sessionStorage.getItem(LOCK_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts) || Date.now() - ts > LOCK_TTL_MS) {
      sessionStorage.removeItem(LOCK_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function setCheckoutFlowLock(active: boolean): void {
  checkoutFlowLock = active;
  if (typeof window === "undefined") return;
  try {
    if (active) {
      sessionStorage.setItem(LOCK_KEY, String(Date.now()));
    } else {
      sessionStorage.removeItem(LOCK_KEY);
    }
  } catch {
    /* ignore */
  }
}

export function isCheckoutFlowLock(): boolean {
  return checkoutFlowLock || readLockFromSession();
}

export function isCheckoutStackPath(pathname: string): boolean {
  const bare = (pathname || "").replace(/^\/[a-z]{2}(?=\/|$)/, "") || "/";
  if (bare.startsWith("/checkout")) return true;
  if (/^\/orders\/[^/]+\/success/.test(bare)) return true;
  return false;
}

export function shouldKeepStorefrontStackLayer(pathname: string): boolean {
  return isCheckoutFlowLock() || isCheckoutStackPath(pathname);
}