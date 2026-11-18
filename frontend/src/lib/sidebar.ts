/** Min rail: 8px pad + 40px square nav button + 8px pad. */
export const SIDEBAR_ICON_WIDTH = 56;
export const SIDEBAR_DEFAULT_WIDTH = 240;
export const SIDEBAR_MAX_WIDTH = 280;
/** Below this width labels hide and nav becomes square icon buttons. */
export const SIDEBAR_ICON_MODE_MAX = 120;

export const SIDEBAR_WIDTH_STORAGE_KEY = "storebox-sidebar-width";

export function clampSidebarWidth(width: number): number {
  return Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_ICON_WIDTH, Math.round(width)));
}

export function isSidebarIconMode(width: number): boolean {
  return width <= SIDEBAR_ICON_MODE_MAX;
}

export function readBootSidebarWidth(): number | null {
  if (typeof document === "undefined") return null;
  const raw = document.documentElement.dataset.sidebarWidth;
  if (!raw) return null;
  const value = Number(raw);
  if (!Number.isFinite(value)) return null;
  return clampSidebarWidth(value);
}

export function readStoredSidebarWidth(): number {
  if (typeof window === "undefined") return SIDEBAR_DEFAULT_WIDTH;
  const boot = readBootSidebarWidth();
  if (boot !== null) return boot;
  try {
    const raw = window.localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY);
    if (!raw) return SIDEBAR_DEFAULT_WIDTH;
    const value = Number(raw);
    if (!Number.isFinite(value)) return SIDEBAR_DEFAULT_WIDTH;
    return clampSidebarWidth(value);
  } catch {
    return SIDEBAR_DEFAULT_WIDTH;
  }
}

/** Client-first width: boot script value, else storage, else default. */
export function getClientSidebarWidth(): number {
  if (typeof window === "undefined") return SIDEBAR_DEFAULT_WIDTH;
  return readStoredSidebarWidth();
}

export function persistSidebarWidth(width: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(clampSidebarWidth(width)));
  } catch {
    /* ignore */
  }
}
