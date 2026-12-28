import { isLocale } from "@/lib/locale";
import type {
  AccountStatus,
  AuthSessionPayload,
  SessionRole,
  ShopStatus,
} from "@/types/api";

/** Companion cookie — UX gate for proxy/RSC. JWT cookies are the trust boundary. */
export const AUTH_SESSION_COOKIE = "storebox-session";

/** Match backend SESSION_TTL_DAYS / REFRESH_TTL_DAYS (30d). */
const MAX_AGE_SEC = 60 * 60 * 24 * 30;

export type AuthRole = SessionRole;
export type AuthSession = AuthSessionPayload;

export type { AccountStatus, ShopStatus };

export type GateDecision =
  | "ok"
  | "login"
  | "maintenance"
  | "blocked"
  | "frozen"
  | "expired";

export type WriteAuthSessionOptions = {
  uid?: string;
  phone?: string | null;
  role?: AuthRole;
  account_status?: AccountStatus;
  shop_status?: ShopStatus;
  platform_maintenance?: boolean;
  store_id?: number | null;
  /** Seconds from now until expiry. Negative = already expired. Default 30d. */
  expOffsetSec?: number;
};

export type DemoStatus = "blocked" | "frozen" | "maintenance" | "expired";

const ACCOUNT_STATUSES: readonly AccountStatus[] = [
  "active",
  "frozen",
  "blocked",
] as const;

const SHOP_STATUSES: readonly ShopStatus[] = [
  "active",
  "frozen",
  "maintenance",
] as const;

const ROLES: readonly AuthRole[] = [
  "owner",
  "manager",
  "platform_admin",
] as const;

export function isDesignMode(): boolean {
  return process.env.NEXT_PUBLIC_DESIGN_MODE === "1";
}

export function readPlatformMaintenance(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MAINTENANCE === "1";
}

function isAccountStatus(value: unknown): value is AccountStatus {
  return (
    typeof value === "string" &&
    (ACCOUNT_STATUSES as readonly string[]).includes(value)
  );
}

function isShopStatus(value: unknown): value is ShopStatus {
  return (
    typeof value === "string" &&
    (SHOP_STATUSES as readonly string[]).includes(value)
  );
}

function isAuthRole(value: unknown): value is AuthRole {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

function isAuthSession(value: unknown): value is AuthSession {
  if (!value || typeof value !== "object") return false;
  const s = value as Record<string, unknown>;
  const storeIdOk =
    s.store_id === undefined ||
    s.store_id === null ||
    (typeof s.store_id === "number" && Number.isFinite(s.store_id));
  return (
    s.v === 1 &&
    typeof s.uid === "string" &&
    s.uid.length > 0 &&
    (s.phone === null || typeof s.phone === "string") &&
    isAuthRole(s.role) &&
    isAccountStatus(s.account_status) &&
    isShopStatus(s.shop_status) &&
    typeof s.platform_maintenance === "boolean" &&
    storeIdOk &&
    typeof s.iat === "number" &&
    Number.isFinite(s.iat) &&
    typeof s.exp === "number" &&
    Number.isFinite(s.exp)
  );
}

export function serializeAuthSession(session: AuthSession): string {
  return encodeURIComponent(JSON.stringify(session));
}

/** Safe parse. Legacy cookie value `1` is invalid (requires re-login). */
export function parseAuthSession(
  raw: string | null | undefined,
): AuthSession | null {
  if (!raw || raw === "1") return null;
  try {
    // Cookie may arrive URL-encoded (Set-Cookie) or already decoded (Next cookies()).
    let text = raw;
    try {
      text = decodeURIComponent(raw);
    } catch {
      text = raw;
    }
    const data: unknown = JSON.parse(text);
    if (!isAuthSession(data)) return null;
    return data;
  } catch {
    return null;
  }
}

/**
 * Gate order after a session is present (or not):
 * missing → login; expired → expired; maintenance → maintenance;
 * blocked → blocked; frozen → frozen; else ok.
 */
export function resolveGateDecision(
  session: AuthSession | null,
): GateDecision {
  if (!session) return "login";
  const now = Math.floor(Date.now() / 1000);
  if (session.exp <= now) return "expired";
  if (
    readPlatformMaintenance() ||
    session.platform_maintenance ||
    session.shop_status === "maintenance"
  ) {
    return "maintenance";
  }
  if (session.account_status === "blocked") return "blocked";
  if (
    session.account_status === "frozen" ||
    session.shop_status === "frozen"
  ) {
    return "frozen";
  }
  return "ok";
}

export function buildAuthSession(
  options: WriteAuthSessionOptions = {},
): AuthSession {
  const now = Math.floor(Date.now() / 1000);
  const expOffset = options.expOffsetSec ?? MAX_AGE_SEC;
  return {
    v: 1,
    uid: options.uid ?? `demo-${now}`,
    phone: options.phone ?? null,
    role: options.role ?? "owner",
    account_status: options.account_status ?? "active",
    shop_status: options.shop_status ?? "active",
    platform_maintenance: options.platform_maintenance ?? false,
    store_id: options.store_id ?? null,
    iat: now,
    exp: now + expOffset,
  };
}

/**
 * Design-mode only helper to mint a demo companion cookie.
 * Production JWTs still come from the backend Set-Cookie.
 */
export function writeAuthSessionCookie(
  options: WriteAuthSessionOptions = {},
): void {
  if (typeof document === "undefined") return;
  if (!isDesignMode()) return;
  syncCompanionSession(buildAuthSession(options));
}

/**
 * Overwrite UX companion cookie from a trusted auth response.
 * Rebases iat/exp on the browser clock so Docker/host skew cannot mark a fresh
 * session as expired and bounce to login right after register/login.
 */
export function syncCompanionSession(session: AuthSession): void {
  if (typeof document === "undefined") return;
  const now = Math.floor(Date.now() / 1000);
  const patched: AuthSession = {
    ...session,
    iat: now,
    exp: now + MAX_AGE_SEC,
  };
  const value = serializeAuthSession(patched);
  document.cookie = `${AUTH_SESSION_COOKIE}=${value}; path=/; max-age=${MAX_AGE_SEC}; SameSite=Lax`;
}

/** Logout fallback when backend clear fails or for design-mode cookies. */
export function clearAuthSessionCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${AUTH_SESSION_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
  document.cookie = `console-ops-mock=; path=/; max-age=0; SameSite=Lax`;
}

export function isDemoStatus(value: string | null | undefined): value is DemoStatus {
  return (
    value === "blocked" ||
    value === "frozen" ||
    value === "maintenance" ||
    value === "expired"
  );
}

/** Map login `?demo_status=` to session write options (design mode only). */
export function sessionOptionsFromDemoStatus(
  demo: DemoStatus | null | undefined,
): WriteAuthSessionOptions {
  switch (demo) {
    case "blocked":
      return { account_status: "blocked" };
    case "frozen":
      return { account_status: "frozen" };
    case "maintenance":
      return { shop_status: "maintenance" };
    case "expired":
      return { expOffsetSec: -60 };
    default:
      return {};
  }
}

export function hrefForGateDecision(
  decision: GateDecision,
  locale: string,
  successHref: string,
): string {
  if (decision === "maintenance") return `/${locale}/status/maintenance`;
  if (decision === "blocked") return `/${locale}/status/blocked`;
  if (decision === "frozen") return `/${locale}/status/frozen`;
  if (decision === "expired") {
    return `/${locale}/login?reason=session_expired`;
  }
  if (decision === "login") {
    return `/${locale}/login?reason=auth`;
  }
  return successHref;
}

/**
 * After a successful login/register API response: never bounce to login.
 * Only status gates (maintenance/blocked/frozen) override the success href.
 */
export function hrefAfterAuthSuccess(
  session: AuthSession | null | undefined,
  locale: string,
  successHref: string,
): string {
  if (!session) return successHref;
  const decision = resolveGateDecision(session);
  if (
    decision === "maintenance" ||
    decision === "blocked" ||
    decision === "frozen"
  ) {
    return hrefForGateDecision(decision, locale, successHref);
  }
  return successHref;
}

/** Allow a return path inside this console: `/{locale}/all`, `/{locale}/p/...`, or the shop dashboard. */
export function resolveAuthNextPath(
  next: string | null | undefined,
  locale: string,
  fallbackPath: string,
): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return fallbackPath;
  }
  const segments = next.split("/").filter(Boolean);
  if (segments.length < 2 || !isLocale(segments[0])) return fallbackPath;
  const root = segments[1];
  if (root !== "all" && root !== "dashboard" && root !== "p") return fallbackPath;
  if (root === "p" && segments[2] !== "starpay" && segments[2] !== "bitz") return fallbackPath;
  if (segments[0] !== locale) {
    return `/${locale}/${segments.slice(1).join("/")}`;
  }
  return next;
}
