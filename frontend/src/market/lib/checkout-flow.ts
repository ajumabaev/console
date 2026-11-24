/** During place-order → payment → success: avoid cart tab flashes and empty-cart redirects. */
let checkoutFlowLock = false;

export function setCheckoutFlowLock(active: boolean): void {
  checkoutFlowLock = active;
}

export function isCheckoutFlowLock(): boolean {
  return checkoutFlowLock;
}

export function isCheckoutStackPath(pathname: string): boolean {
  const bare = (pathname || "").replace(/^\/[a-z]{2}(?=\/|$)/, "") || "/";
  if (bare.startsWith("/checkout")) return true;
  if (/^\/orders\/[^/]+\/success/.test(bare)) return true;
  return false;
}