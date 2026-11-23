/**
 * NikoVella used pure Next soft-nav (`/{locale}/…`). Storebox keeps the same model
 * on `/s/{slug}/{locale}/…` after proxy + RSC slug headers (see store-slug-server.ts).
 */

export function preferHardStorefrontNavigation(): boolean {
  return false;
}

export function paintLightDocument(): void {
  if (typeof document === "undefined") return;
  try {
    const h = document.documentElement;
    const b = document.body;
    h.classList.remove("dark");
    h.style.backgroundColor = "#ffffff";
    h.style.colorScheme = "light";
    h.dataset.theme = "light";
    if (b) b.style.backgroundColor = "#ffffff";
  } catch {
    /* ignore */
  }
}

export function hardNavigateTo(_path: string): void {
  /* reserved — soft-nav only (NikoVella parity) */
}