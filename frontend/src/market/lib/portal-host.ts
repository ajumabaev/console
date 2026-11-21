/**
 * Market sheets/drawers must portal under `.market-root` so CSS tokens
 * (`--cream`, `--ink`, `--radius-card`, …) resolve — same idea as NikoVella
 * putting tokens on `:root`, but StoreBox scopes them to the shop tree.
 */
export function getMarketPortalHost(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  return (
    (document.querySelector(".market-root") as HTMLElement | null) || document.body
  );
}
