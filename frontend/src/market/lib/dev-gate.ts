/**
 * Browser access without Telegram initData — development only.
 * StarPay equivalent: `NEXT_PUBLIC_DESIGN_MODE=1` (skips Mini App gate).
 *
 * - `npm run up:dev` / `next dev` → open by default (`NODE_ENV=development`)
 * - Force on:  `NEXT_PUBLIC_DEV_GATE_OPEN=1`
 * - Force off: `NEXT_PUBLIC_DEV_GATE_OPEN=0` (test Telegram gate in local)
 * Production images never set this; `NODE_ENV=production` keeps the gate closed.
 */
export function isDevGateOpen(): boolean {
  const flag = process.env.NEXT_PUBLIC_DEV_GATE_OPEN;
  if (flag === "1") return true;
  if (flag === "0") return false;
  return process.env.NODE_ENV === "development";
}
