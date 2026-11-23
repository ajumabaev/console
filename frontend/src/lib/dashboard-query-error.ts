"use client";

import { ApiError, apiFetch } from "@/lib/api-client";
import { localizePath } from "@/lib/locale";
import { rememberStatusReturn } from "@/lib/status-return";
import type { Locale } from "@/types/landing";

export const PLAN_REQUIRED_EVENT = "storebox:plan-required";

const HEALTH_KEY = "storebox:health_check_at";
const HEALTH_MIN_INTERVAL_MS = 30_000;

function readHealthAt(): number {
  try {
    return Number(sessionStorage.getItem(HEALTH_KEY) || "0");
  } catch {
    return 0;
  }
}

function writeHealthAt(ts: number) {
  try {
    sessionStorage.setItem(HEALTH_KEY, String(ts));
  } catch {
    /* ignore */
  }
}

export async function checkBackendHealth(opts?: {
  force?: boolean;
}): Promise<boolean> {
  const now = Date.now();
  const last = readHealthAt();
  if (
    !opts?.force &&
    last &&
    now - last < HEALTH_MIN_INTERVAL_MS
  ) {
    // Assume still ok within window — avoid hammering.
    return true;
  }
  writeHealthAt(now);
  try {
    const data = await apiFetch<{ status?: string }>("/api/health", {
      skipAuthRefresh: true,
    });
    return data?.status === "ok";
  } catch {
    return false;
  }
}

function goStatus(locale: Locale, kind: "fatal" | "not_found" | "offline") {
  rememberStatusReturn();
  const href = localizePath(`/status/${kind}`, locale);
  if (typeof window !== "undefined") {
    window.location.assign(href);
  }
}

function goDashboard(locale: Locale, opts?: { planRequired?: boolean }) {
  const base = localizePath("/dashboard", locale);
  const href = opts?.planRequired ? `${base}?plan=required` : base;
  if (typeof window !== "undefined") {
    const path = window.location.pathname.replace(/\/$/, "");
    const dash = base.replace(/\/$/, "");
    if (path === dash || path.startsWith(`${dash}/`)) {
      window.dispatchEvent(new CustomEvent(PLAN_REQUIRED_EVENT));
      if (opts?.planRequired && path !== dash) {
        window.location.assign(href);
      }
      return;
    }
    window.location.assign(href);
  }
}

function goLogin(locale: Locale): void {
  if (typeof window === "undefined") return;
  const returnTo = `${window.location.pathname}${window.location.search}`;
  const base = localizePath("/login", locale);
  const href =
    returnTo && !returnTo.includes("/login")
      ? `${base}?reason=auth&next=${encodeURIComponent(returnTo)}`
      : `${base}?reason=auth`;
  window.location.assign(href);
}

function isPlanError(error: ApiError): boolean {
  if (error.code === "PLAN_REQUIRED") return true;
  if (error.status === 403 && /plan/i.test(error.code + error.detail)) return true;
  return false;
}

/**
 * Route dashboard API failures: plan → home + modal; 404/5xx → status pages.
 * Health is rate-limited. Returns true if navigation was triggered.
 */
export async function resolveDashboardQueryError(
  error: unknown,
  locale: Locale,
): Promise<boolean> {
  if (typeof window !== "undefined" && !navigator.onLine) {
    goStatus(locale, "offline");
    return true;
  }

  if (error instanceof ApiError) {
    if (isPlanError(error)) {
      goDashboard(locale, { planRequired: true });
      return true;
    }
    if (error.status === 401 || error.code === "AUTH_REQUIRED") {
      goLogin(locale);
      return true;
    }
    if (error.status === 403) {
      if (
        error.code === "DASHBOARD_FORBIDDEN" ||
        error.code === "FORBIDDEN" ||
        error.code === "USER_BLOCKED"
      ) {
        goLogin(locale);
        return true;
      }
      if (error.code === "STORE_NOT_FOUND") {
        goStatus(locale, "not_found");
        return true;
      }
      // Other 403 (store context, permissions) — stay on dashboard, don't fatal.
      goDashboard(locale, { planRequired: /plan/i.test(error.code + error.detail) });
      return true;
    }
    if (error.status === 404) {
      goStatus(locale, "not_found");
      return true;
    }
    if (error.status >= 500) {
      const healthy = await checkBackendHealth();
      goStatus(locale, healthy ? "fatal" : "offline");
      return true;
    }
    // 422 / other client errors — don't bounce to fatal.
    return false;
  }

  const healthy = await checkBackendHealth();
  if (!healthy) {
    goStatus(locale, "offline");
    return true;
  }

  goStatus(locale, "fatal");
  return true;
}
