/** Min rail: 8px pad + 40px square nav button + 8px pad. */
export const SIDEBAR_ICON_WIDTH = 56;
export const SIDEBAR_DEFAULT_WIDTH = 240;
export const SIDEBAR_MAX_WIDTH = 280;
/** Below this width labels hide and nav becomes square icon buttons. */
export const SIDEBAR_ICON_MODE_MAX = 120;

export const SIDEBAR_WIDTH_STORAGE_KEY = "storebox-sidebar-width";
/** Desktop only — mobile drawer always starts closed and is not persisted. */
export const SIDEBAR_OPEN_STORAGE_KEY = "storebox-sidebar-open";

export const DASHBOARD_DESKTOP_MQ = "(min-width: 1024px)";

export function clampSidebarWidth(width: number): number {
  return Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_ICON_WIDTH, Math.round(width)));
}

export function isDashboardDesktopViewport(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia(DASHBOARD_DESKTOP_MQ).matches;
}

/** Desktop open preference. Default open when unset. */
export function readStoredSidebarOpen(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(SIDEBAR_OPEN_STORAGE_KEY);
    if (raw == null) return true;
    return raw === "1" || raw === "true";
  } catch {
    return true;
  }
}

export function persistSidebarOpen(open: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SIDEBAR_OPEN_STORAGE_KEY, open ? "1" : "0");
  } catch {
    /* ignore */
  }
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

/** Boot-script open flag (`1` / `0`). `null` before boot or on SSR. */
export function readBootSidebarOpen(): boolean | null {
  if (typeof document === "undefined") return null;
  const raw = document.documentElement.dataset.sidebarOpen;
  if (raw === "1") return true;
  if (raw === "0") return false;
  return null;
}

export function markSidebarBootReady(): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.sidebarReady = "1";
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
