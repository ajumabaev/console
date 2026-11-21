/**
 * Client-side mock API — no real auth/cart/orders backend calls.
 * StarPay parity: `NEXT_PUBLIC_DESIGN_MODE=1` (set in docker-compose.dev.yml).
 *
 * Forbidden when ENVIRONMENT=production (build/runtime guard).
 *
 * - Explicit on:  `NEXT_PUBLIC_DESIGN_MODE=1`
 * - Explicit off: `NEXT_PUBLIC_DESIGN_MODE=0`
 */
export function isDesignMode(): boolean {
  if (process.env.ENVIRONMENT === "production" || process.env.NODE_ENV === "production") {
    // Never allow design/mock auth in production builds.
    if (process.env.NEXT_PUBLIC_DESIGN_MODE === "1") {
      console.error("NEXT_PUBLIC_DESIGN_MODE=1 is forbidden in production — ignoring");
    }
    return false;
  }
  return process.env.NEXT_PUBLIC_DESIGN_MODE === "1";
}
