/**
 * Pure Next.js soft-nav on `/s/{slug}/{locale}/…` (NikoVella parity: one route segment per screen).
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