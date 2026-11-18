/**
 * Client-side mock API — no real auth/cart/orders backend calls.
 * StarPay parity: `NEXT_PUBLIC_DESIGN_MODE=1` (set in docker-compose.dev.yml).
 *
 * - Explicit on:  `NEXT_PUBLIC_DESIGN_MODE=1`
 * - Explicit off: `NEXT_PUBLIC_DESIGN_MODE=0`
 */
export function isDesignMode(): boolean {
  return process.env.NEXT_PUBLIC_DESIGN_MODE === "1";
}
