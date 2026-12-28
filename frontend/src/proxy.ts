import { NextResponse, type NextRequest } from "next/server";

import {
  AUTH_SESSION_COOKIE,
  buildAuthSession,
  isDesignMode,
  parseAuthSession,
  resolveGateDecision,
  serializeAuthSession,
  type GateDecision,
} from "@/lib/auth-session";
import {
  DASHBOARD_SCREENSHOT_HEADER,
  isDashboardScreenshotRequest,
} from "@/lib/dashboard-screenshot";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  getLocaleFromPathname,
  isLocale,
  parseAcceptLanguage,
} from "@/lib/locale";
import type { Locale } from "@/types/landing";

const ACCESS_COOKIE = "storebox_access";
const REFRESH_COOKIE = "storebox_refresh";

/** Never allow credentials / PII to linger in the address bar. */
const SENSITIVE_QUERY_KEYS = [
  "password",
  "confirmPassword",
  "confirm_password",
  "phone",
  "phone_e164",
  "token",
  "otp",
  "code",
] as const;

function redirectIfSensitiveQuery(request: NextRequest): NextResponse | null {
  const url = request.nextUrl.clone();
  let dirty = false;
  for (const key of SENSITIVE_QUERY_KEYS) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      dirty = true;
    }
  }
  if (!dirty) return null;
  return NextResponse.redirect(url, 303);
}

function isDashboardPath(pathname: string): boolean {
  const segments = pathname.split("/").filter(Boolean);
  return (
    segments.length >= 2 && isLocale(segments[0]) && segments[1] === "dashboard"
  );
}

function isOpsPath(pathname: string): boolean {
  const segments = pathname.split("/").filter(Boolean);
  return (
    segments.length >= 2 &&
    isLocale(segments[0]) &&
    (segments[1] === "all" || segments[1] === "p")
  );
}

function isStatusPath(pathname: string): boolean {
  const segments = pathname.split("/").filter(Boolean);
  return (
    segments.length >= 2 && isLocale(segments[0]) && segments[1] === "status"
  );
}

function isAuthFormPath(pathname: string): boolean {
  const segments = pathname.split("/").filter(Boolean);
  return (
    segments.length >= 2 &&
    isLocale(segments[0]) &&
    (segments[1] === "login" || segments[1] === "register")
  );
}

function isRetiredAuthPath(pathname: string): boolean {
  const tail = pathname.split("/").filter(Boolean).at(-1);
  return tail === "login" || tail === "register" || tail === "forgot-password";
}

function nextForHome(request: NextRequest): NextResponse {
  const raw = request.cookies.get(AUTH_SESSION_COOKIE)?.value;
  const sessionOk = resolveGateDecision(parseAuthSession(raw)) === "ok";
  const mock =
    process.env.NODE_ENV === "development" &&
    request.cookies.get("console-ops-mock")?.value === "1";
  const hasAccess = Boolean(request.cookies.get(ACCESS_COOKIE)?.value);
  if (sessionOk && (isDesignMode() || mock || hasAccess)) {
    const preferred = readPreferredLocale(request);
    const locale = preferred ?? detectFirstVisitLocale(request);
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}/all`;
    url.search = "";
    const response = NextResponse.redirect(url, 307);
    if (!preferred) withLocaleCookie(response, locale);
    return response;
  }
  const response = NextResponse.next();
  if (!readPreferredLocale(request)) {
    withLocaleCookie(response, detectFirstVisitLocale(request));
  }
  return response;
}

/** Public storefront paths — no locale prefix rewrite. */
function isStorefrontPath(pathname: string): boolean {
  const segments = pathname.split("/").filter(Boolean);
  return segments[0] === "s" || segments[0] === "m";
}

/**
 * Market-only first segments that must never live under `/{locale}/…` (platform).
 * Soft-nav / cleared slug can emit `/ru/orders` → Console 404; recover via cookie.
 */
const MARKET_ROUTE_ROOTS = new Set([
  "orders",
  "cart",
  "catalog",
  "product",
  "checkout",
  "profile",
  "settings",
  "search",
  "about",
  "contact",
  "faq",
  // Platform owns /{locale}/terms|privacy|cookies (landing DocumentPage).
  // Market copies live only under /s/{slug}/{lang}/… — do not steal them here.
]);

function isStrayMarketPath(pathname: string): boolean {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length < 2 || !isLocale(segments[0])) return false;
  return MARKET_ROUTE_ROOTS.has(segments[1]);
}

function readStoreSlugCookie(request: NextRequest): string | null {
  const raw = request.cookies.get("storebox-store-slug")?.value;
  if (!raw) return null;
  try {
    const slug = decodeURIComponent(raw).trim().toLowerCase();
    if (!slug || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(slug)) return null;
    return slug;
  } catch {
    return null;
  }
}

/**
 * Tenant host `{slug}.{STOREFRONT_BASE_DOMAIN}` → slug.
 * Apex / www stay on marketing; unset env disables host resolve.
 */
function resolveStorefrontSlugFromHost(hostHeader: string): string | null {
  const base = (process.env.STOREFRONT_BASE_DOMAIN || "")
    .trim()
    .toLowerCase()
    .replace(/^\.+|\.+$/g, "");
  if (!base) return null;

  const hostname = hostHeader.split(":")[0]?.trim().toLowerCase() ?? "";
  if (!hostname || hostname === base || hostname === `www.${base}`) {
    return null;
  }

  const suffix = `.${base}`;
  if (!hostname.endsWith(suffix)) return null;

  const slug = hostname.slice(0, -suffix.length);
  // Single DNS label only — reject nested `a.b.{base}`.
  if (!slug || slug.includes(".")) return null;
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(slug)) return null;
  return slug;
}

function readPreferredLocale(request: NextRequest): Locale | null {
  const cookie = request.cookies.get(LOCALE_COOKIE)?.value;
  return isLocale(cookie) ? cookie : null;
}

function detectFirstVisitLocale(request: NextRequest): Locale {
  return (
    parseAcceptLanguage(request.headers.get("accept-language")) ??
    DEFAULT_LOCALE
  );
}

const STORE_SLUG_HEADER = "x-storebox-store-slug";
const STORE_PATH_HEADER = "x-storebox-pathname";

/** RSC/data requests must know tenant slug (NikoVella was single-store; Storebox is `/s/{slug}/…`). */
function nextForStorefront(request: NextRequest, storeSlug: string): NextResponse {
  const headers = new Headers(request.headers);
  headers.set(STORE_SLUG_HEADER, storeSlug);
  headers.set(STORE_PATH_HEADER, request.nextUrl.pathname);
  const response = NextResponse.next({ request: { headers } });
  response.cookies.set("storebox-store-slug", storeSlug, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  return response;
}

function withLocaleCookie(
  response: NextResponse,
  locale: Locale,
): NextResponse {
  response.cookies.set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  return response;
}

function clearAuthCookies(response: NextResponse): void {
  const expired = { path: "/", maxAge: 0 } as const;
  response.cookies.set(AUTH_SESSION_COOKIE, "", expired);
  response.cookies.set(ACCESS_COOKIE, "", { ...expired, httpOnly: true });
  // Clear both current path=/ and legacy path=/api/auth refresh cookies.
  response.cookies.set(REFRESH_COOKIE, "", {
    path: "/",
    maxAge: 0,
    httpOnly: true,
  });
  response.cookies.set(REFRESH_COOKIE, "", {
    path: "/api/auth",
    maxAge: 0,
    httpOnly: true,
  });
}

function redirectToLogin(
  request: NextRequest,
  locale: Locale,
  decision: Extract<GateDecision, "login" | "expired">,
  options?: { wipeCookies?: boolean },
): NextResponse {
  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/";
  loginUrl.search = "";
  const returnTo = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  // Never bounce back into a redirect loop via nested next=.
  if (returnTo.includes("/login") || returnTo.includes("/register")) {
    loginUrl.searchParams.delete("next");
  } else {
    loginUrl.searchParams.set("next", returnTo);
  }
  if (decision === "expired") {
    loginUrl.searchParams.set("reason", "session_expired");
  } else {
    loginUrl.searchParams.set("reason", "auth");
  }
  const response = NextResponse.redirect(loginUrl, 307);
  // Only wipe on definitive auth failure. Network blips during docker/dev
  // restart must not destroy a still-valid refresh cookie.
  if (options?.wipeCookies !== false) {
    clearAuthCookies(response);
  }
  return response;
}

function redirectToStatus(
  request: NextRequest,
  locale: Locale,
  kind: "maintenance" | "blocked" | "frozen",
): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}/status/${kind}`;
  url.search = "";
  return NextResponse.redirect(url, 307);
}

function backendOrigin(): string {
  const raw = (
    process.env.API_INTERNAL_URL ||
    process.env.API_PROXY_TARGET ||
    "http://127.0.0.1:8000"
  ).replace(/\/$/, "");
  return raw.replace(/\/api$/i, "");
}

type RefreshAttempt =
  | { ok: true; setCookies: string[] }
  | { ok: false; reason: "denied" | "network" };

/** When access cookie expired/missing but refresh remains, rotate via backend. */
async function tryRefreshAuthCookies(
  request: NextRequest,
): Promise<RefreshAttempt> {
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refresh) return { ok: false, reason: "denied" };
  try {
    const { internalServiceHeaders } = await import("@/lib/internal-token");
    const res = await fetch(`${backendOrigin()}/api/auth/refresh`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        Cookie: `${REFRESH_COOKIE}=${refresh}`,
        ...internalServiceHeaders(),
      },
      cache: "no-store",
    });
    if (!res.ok) {
      // 5xx / empty during backend boot → treat as transient.
      if (res.status >= 500) return { ok: false, reason: "network" };
      return { ok: false, reason: "denied" };
    }
    if (typeof res.headers.getSetCookie === "function") {
      const setCookies = res.headers.getSetCookie();
      if (setCookies.length === 0) return { ok: false, reason: "network" };
      return { ok: true, setCookies };
    }
    const single = res.headers.get("set-cookie");
    if (!single) return { ok: false, reason: "network" };
    return { ok: true, setCookies: [single] };
  } catch {
    return { ok: false, reason: "network" };
  }
}

function applySetCookies(
  response: NextResponse,
  setCookies: string[],
): NextResponse {
  for (const cookie of setCookies) {
    response.headers.append("Set-Cookie", cookie);
  }
  return response;
}

/** Merge Set-Cookie pairs into the inbound Cookie header for RSC/downstream. */
function nextWithRefreshedCookies(
  request: NextRequest,
  setCookies: string[],
): NextResponse {
  const jar = new Map<string, string>();
  const existing = request.headers.get("cookie") || "";
  for (const part of existing.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    jar.set(trimmed.slice(0, eq), trimmed.slice(eq + 1));
  }
  for (const sc of setCookies) {
    const pair = sc.split(";", 1)[0] ?? "";
    const eq = pair.indexOf("=");
    if (eq <= 0) continue;
    jar.set(pair.slice(0, eq).trim(), pair.slice(eq + 1));
  }
  const cookieHeader = Array.from(jar.entries())
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
  const headers = new Headers(request.headers);
  headers.set("cookie", cookieHeader);
  return applySetCookies(NextResponse.next({ request: { headers } }), setCookies);
}

/**
 * Companion `storebox-session` is UX-only. Outside DESIGN_MODE, JWT cookies are
 * required; access missing + refresh present → one refresh rotate.
 */
async function applyDashboardGate(
  request: NextRequest,
  locale: Locale,
): Promise<NextResponse | null> {
  const screenshot = isDashboardScreenshotRequest(
    request.nextUrl.search,
    request.headers.get(DASHBOARD_SCREENSHOT_HEADER),
  );
  const raw = request.cookies.get(AUTH_SESSION_COOKIE)?.value;
  const session = parseAuthSession(raw);
  const decision = resolveGateDecision(session);

  if (screenshot && (decision === "login" || decision === "expired")) {
    const headers = new Headers(request.headers);
    headers.set(DASHBOARD_SCREENSHOT_HEADER, "1");
    const response = NextResponse.next({ request: { headers } });
    const minted = buildAuthSession({ role: "owner", store_id: 1 });
    response.cookies.set(AUTH_SESSION_COOKIE, serializeAuthSession(minted), {
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
      sameSite: "lax",
    });
    return response;
  }

  switch (decision) {
    case "login":
    case "expired":
      return redirectToLogin(request, locale, decision);
    case "maintenance":
      return redirectToStatus(request, locale, "maintenance");
    case "blocked":
      return redirectToStatus(request, locale, "blocked");
    case "frozen":
      return redirectToStatus(request, locale, "frozen");
    case "ok":
      break;
  }

  if (screenshot) {
    const headers = new Headers(request.headers);
    headers.set(DASHBOARD_SCREENSHOT_HEADER, "1");
    return NextResponse.next({ request: { headers } });
  }

  if (isDesignMode()) {
    return null;
  }

  if (
    process.env.NODE_ENV === "development" &&
    request.cookies.get("console-ops-mock")?.value === "1"
  ) {
    return null;
  }

  const hasAccess = Boolean(request.cookies.get(ACCESS_COOKIE)?.value);
  const hasRefresh = Boolean(request.cookies.get(REFRESH_COOKIE)?.value);

  if (!hasAccess && !hasRefresh) {
    // Companion cookie alone is not enough — but do not wipe a path-scoped
    // legacy refresh cookie the browser simply did not attach to this URL.
    return redirectToLogin(request, locale, "login", { wipeCookies: false });
  }

  if (!hasAccess && hasRefresh) {
    const attempt = await tryRefreshAuthCookies(request);
    if (attempt.ok) {
      return nextWithRefreshedCookies(request, attempt.setCookies);
    }
    if (attempt.reason === "network") {
      // Backend restart / ECONNRESET: keep cookies, soft-send to login.
      return redirectToLogin(request, locale, "expired", {
        wipeCookies: false,
      });
    }
    return redirectToLogin(request, locale, "expired", { wipeCookies: true });
  }

  return null;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api")) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/_next")) {
    const isImmutable =
      pathname.startsWith("/_next/static") || pathname.startsWith("/_next/image");
    if (isImmutable) return NextResponse.next();
    const slug = readStoreSlugCookie(request);
    if (slug) {
      const headers = new Headers(request.headers);
      headers.set(STORE_SLUG_HEADER, slug);
      headers.set(STORE_PATH_HEADER, pathname);
      const response = NextResponse.next({ request: { headers } });
      response.cookies.set("storebox-store-slug", slug, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
      });
      return response;
    }
    return NextResponse.next();
  }

  if (
    pathname === "/sitemap.xml" ||
    pathname === "/robots.txt" ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const scrubbed = redirectIfSensitiveQuery(request);
  if (scrubbed) return scrubbed;

  if (isRetiredAuthPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url, 307);
  }

  if (pathname === "/") {
    return nextForHome(request);
  }

  const localePrefix = getLocaleFromPathname(pathname);
  if (localePrefix) {
    if (pathname === `/${localePrefix}`) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      return NextResponse.redirect(url, 307);
    }
    // Recover soft-nav that dropped `/s/{slug}` (e.g. `/ru/orders` → Console 404).
    if (isStrayMarketPath(pathname)) {
      const storeSlug = readStoreSlugCookie(request);
      if (storeSlug) {
        const url = request.nextUrl.clone();
        url.pathname = `/s/${storeSlug}${pathname}`;
        return NextResponse.redirect(url, 307);
      }
    }

    // Status pages must stay ungated to avoid redirect loops.
    if (isStatusPath(pathname)) {
      return NextResponse.next();
    }

    // Dashboard gate order: auth → maintenance → blocked → frozen (+ JWT).
    if (isDashboardPath(pathname) || isOpsPath(pathname)) {
      const gated = await applyDashboardGate(request, localePrefix);
      if (gated) return gated;
      return NextResponse.next();
    }

    // Login/register: avoid redirect loops with stale companion / dead JWT.
    if (isAuthFormPath(pathname)) {
      const reason = request.nextUrl.searchParams.get("reason");
      const kickedOut =
        reason === "auth" || reason === "session_expired";

      if (kickedOut) {
        const response = NextResponse.next();
        clearAuthCookies(response);
        return response;
      }

      const raw = request.cookies.get(AUTH_SESSION_COOKIE)?.value;
      const session = parseAuthSession(raw);
      const sessionOk = resolveGateDecision(session) === "ok";
      const hasAccess = Boolean(request.cookies.get(ACCESS_COOKIE)?.value);

      if (sessionOk) {
        // Companion alone is not enough; require access JWT (or design mode).
        if (!isDesignMode() && !hasAccess) {
          const response = NextResponse.next();
          clearAuthCookies(response);
          return response;
        }
        const dash = request.nextUrl.clone();
        dash.pathname = `/${localePrefix}/all`;
        dash.search = "";
        return NextResponse.redirect(dash, 307);
      }
      return NextResponse.next();
    }

    // Serve the URL as-is. Do not overwrite sticky preference from path —
    // only the language switcher (or first `/` visit) writes the cookie.
    return NextResponse.next();
  }

  const preferred = readPreferredLocale(request);
  const locale = preferred ?? detectFirstVisitLocale(request);
  const url = request.nextUrl.clone();
  url.pathname = pathname === "/" ? `/${locale}` : `/${locale}${pathname}`;

  const response = NextResponse.redirect(url, 307);
  // Persist only when user has no preference yet (first auto-detect).
  if (!preferred) {
    withLocaleCookie(response, locale);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
