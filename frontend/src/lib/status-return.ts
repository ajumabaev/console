import { localizePath } from "@/lib/locale";
import type { Locale } from "@/types/landing";

const STATUS_RETURN_KEY = "storebox:status_return";
/** Prevents fatal ↔ dashboard ping-pong when dashboard APIs still fail. */
const FATAL_AUTO_BACK_KEY = "storebox:fatal_auto_back_at";
const FATAL_AUTO_BACK_COOLDOWN_MS = 120_000;

function isStatusPath(pathname: string): boolean {
  return /\/status(?:\/|$)/.test(pathname);
}

export function canAutoReturnFromFatal(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const last = Number(sessionStorage.getItem(FATAL_AUTO_BACK_KEY) || "0");
    if (!last) return true;
    return Date.now() - last >= FATAL_AUTO_BACK_COOLDOWN_MS;
  } catch {
    return true;
  }
}

export function markFatalAutoReturn(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(FATAL_AUTO_BACK_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
}

/** Remember where the user was before a status redirect. */
export function rememberStatusReturn(pathnameWithSearch?: string): void {
  if (typeof window === "undefined") return;
  try {
    const value =
      pathnameWithSearch ??
      `${window.location.pathname}${window.location.search}`;
    if (!value || isStatusPath(value)) return;
    sessionStorage.setItem(STATUS_RETURN_KEY, value);
  } catch {
    /* ignore */
  }
}

/** Consume saved return URL (or dashboard fallback). */
export function consumeStatusReturn(locale: Locale): string {
  if (typeof window === "undefined") {
    return localizePath("/dashboard", locale);
  }
  try {
    const saved = sessionStorage.getItem(STATUS_RETURN_KEY);
    sessionStorage.removeItem(STATUS_RETURN_KEY);
    if (saved && saved.startsWith("/") && !isStatusPath(saved)) {
      return saved;
    }
  } catch {
    /* ignore */
  }
  return localizePath("/dashboard", locale);
}

export function peekStatusReturn(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return sessionStorage.getItem(STATUS_RETURN_KEY);
  } catch {
    return null;
  }
}
