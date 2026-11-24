/** Same Telegram WebView tab — skip full splash after first successful gate (iOS full reload). */
const BOOT_OK_KEY = "storebox:market-boot-ready";
const BOOT_TS_KEY = "storebox:market-boot-at";
const BOOT_TTL_MS = 4 * 60 * 60 * 1000;

export function isMarketBootSessionWarm(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const ok = sessionStorage.getItem(BOOT_OK_KEY);
    if (ok !== "1") return false;
    const raw = sessionStorage.getItem(BOOT_TS_KEY);
    const at = raw ? Number.parseInt(raw, 10) : 0;
    if (!at || Date.now() - at > BOOT_TTL_MS) {
      sessionStorage.removeItem(BOOT_OK_KEY);
      sessionStorage.removeItem(BOOT_TS_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function markMarketBootSessionReady(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(BOOT_OK_KEY, "1");
    sessionStorage.setItem(BOOT_TS_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
}

export function clearMarketBootSession(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(BOOT_OK_KEY);
    sessionStorage.removeItem(BOOT_TS_KEY);
  } catch {
    /* ignore */
  }
}