/**
 * Market client API — no global inter-request throttle (unlike cart SYNC_IDLE_MS coalescing).
 * Backend `ApiRateLimitMiddleware` (per minute): GET read 2000, POST mutation 300,
 * checkout/cart/orders POST 60 (money), auth 30. 429 → ClientApiError code RATE_LIMITED.
 */
import { getCurrentLocale } from "@/market/lib/locale-preference";
import { browserApiPath, normalizeApiPath } from "@/market/lib/api-path";
import { DESIGN_MOCK_PASSTHROUGH, designMockFetch } from "@/market/lib/design-mock-api";
import { isDesignMode } from "@/market/lib/design-mode";
import { markCustomerBlocked } from "@/market/lib/customer-blocked-store";
import { markSessionExpired } from "@/market/lib/session-expired-store";
import { getActiveStoreSlug } from "@/market/lib/store-slug";
import { getStoreboxDeviceId, STOREBOX_DEVICE_HEADER } from "@/lib/device-id";
import { getTelegramInitData } from "@/market/lib/telegram-webapp";

export { normalizeApiPath } from "@/market/lib/api-path";

/** Dashboard JWT refresh cookie — market guests usually have none. */
const REFRESH_COOKIE_HINT = "storebox_refresh";

function hasRefreshCookie(): boolean {
  if (typeof document === "undefined") return false;
  try {
    return document.cookie.split(";").some((part) => part.trim().startsWith(`${REFRESH_COOKIE_HINT}=`));
  } catch {
    return false;
  }
}

const API_PREFIX = "/api";

/**
 * Base that already ends with `/api`. Relative paths from {@link normalizeApiPath}
 * are then `/public/…`, `/auth/…`, etc. (never include another `/api` segment).
 *
 * Docker sets `API_INTERNAL_URL=http://backend:8000` (origin only) — append `/api`.
 */
function getApiBase(): string {
  if (typeof window === "undefined") {
    const raw = (process.env.API_INTERNAL_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
    return /\/api$/i.test(raw) ? raw : `${raw}/api`;
  }
  return API_PREFIX;
}

export class ClientApiError extends Error {
  constructor(
    public code: string,
    public clientMessage: string,
    public status: number,
  ) {
    super(clientMessage);
  }
}

type ApiFetchOptions = RequestInit & {
  skipAuthRefresh?: boolean;
};

let refreshPromise: Promise<boolean> | null = null;
let reauthPromise: Promise<boolean> | null = null;
let ensureSessionPromise: Promise<boolean> | null = null;

async function waitForTelegramInitData(timeoutMs: number): Promise<string> {
  if (typeof window === "undefined") return "";
  if (isDesignMode()) return "";
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const tg = window.Telegram?.WebApp;
    const initData = (tg?.initData || "").trim();
    if (initData) return initData;
    await new Promise((r) => setTimeout(r, 50));
  }
  return getTelegramInitData();
}

function clientTimezone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

async function tryRefreshSession(): Promise<boolean> {
  if (isDesignMode()) return true;
  // Market shoppers authenticate via Telegram initData, not dashboard JWT.
  if (!hasRefreshCookie()) return false;
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${getApiBase()}/auth/refresh`, {
          method: "POST",
          credentials: "include",
          cache: "no-store",
          signal: AbortSignal.timeout(12_000),
        });
        if (!res.ok) return false;
        const data = (await res.json().catch(() => null)) as { ok?: boolean; user?: unknown } | null;
        if (!data || data.ok === false) return false;
        return Boolean(data.user);
      } catch {
        return false;
      }
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function tryTelegramReauth(waitMs = 2000): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (isDesignMode()) return true;
  const initData = await waitForTelegramInitData(waitMs);
  if (!initData) return false;

  if (!reauthPromise) {
    reauthPromise = (async () => {
      try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          "X-Telegram-Init-Data": initData,
          "Accept-Language": getCurrentLocale(),
          "X-Locale": getCurrentLocale(),
        };
        const storeSlug = getActiveStoreSlug();
        if (storeSlug) headers["X-Store-Slug"] = storeSlug;
        const res = await fetch(browserApiPath("/auth/telegram"), {
          method: "POST",
          credentials: "include",
          cache: "no-store",
          signal: AbortSignal.timeout(12_000),
          headers,
          body: JSON.stringify({
            timezone: clientTimezone(),
            locale: getCurrentLocale(),
          }),
        });
        return res.ok;
      } catch {
        return false;
      }
    })().finally(() => {
      reauthPromise = null;
    });
  }
  return reauthPromise;
}

async function recoverSession(preferTelegram: boolean): Promise<boolean> {
  if (isDesignMode()) return true;
  // Prefer Telegram for market; only hit dashboard refresh when a cookie exists.
  if (preferTelegram) {
    if (await tryTelegramReauth(2500)) return true;
    return tryRefreshSession();
  }
  if (await tryTelegramReauth(800)) return true;
  return tryRefreshSession();
}

/** Restore cookies: refresh access token, then Telegram re-login if needed. */
export async function ensureSession(opts?: { force?: boolean }): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (isDesignMode()) return true;
  const force = !!opts?.force;
  if (force) return recoverSession(true);
  if (!ensureSessionPromise) {
    ensureSessionPromise = recoverSession(false).finally(() => {
      ensureSessionPromise = null;
    });
  }
  return ensureSessionPromise;
}

export async function refreshSession(): Promise<boolean> {
  return tryRefreshSession();
}

export async function apiFetch<T>(path: string, init: ApiFetchOptions = {}): Promise<T> {
  if (isDesignMode()) {
    try {
      const mocked = designMockFetch<T>(path, init);
      if (mocked !== DESIGN_MOCK_PASSTHROUGH) return mocked;
    } catch (error) {
      if (error instanceof ClientApiError) throw error;
      const err = error as { code?: string; clientMessage?: string; status?: number };
      if (err?.code && typeof err.status === "number") {
        throw new ClientApiError(err.code, err.clientMessage || "", err.status);
      }
      throw error;
    }
  }

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new ClientApiError("NETWORK_OFFLINE", "", 0);
  }

  const normalized = normalizeApiPath(path);
  const headers = new Headers(init.headers || {});
  if (
    !headers.has("Content-Type") &&
    init.body &&
    !(typeof FormData !== "undefined" && init.body instanceof FormData)
  ) {
    headers.set("Content-Type", "application/json");
  }
  if (typeof window !== "undefined") {
    const locale = getCurrentLocale();
    headers.set("Accept-Language", locale);
    headers.set("X-Locale", locale);
    headers.set(STOREBOX_DEVICE_HEADER, getStoreboxDeviceId());
  }
  const storeSlug = getActiveStoreSlug();
  if (storeSlug) {
    headers.set("X-Store-Slug", storeSlug);
  }

  // Cart / checkout / orders must send Telegram identity (account-bound shopper).
  const needsTelegram =
    normalized.includes("/auth/telegram") ||
    normalized === "/me" ||
    /\/me(?:\/|$|\?)/.test(normalized) ||
    /\/cart(?:\/|$|\?)/.test(normalized) ||
    /\/checkout(?:\/|$|\?)/.test(normalized) ||
    /\/payments\/[^/]+\/confirm/.test(normalized) ||
    /\/orders(?:\/|$|\?)/.test(normalized) ||
    /\/activity(?:\/|$|\?)/.test(normalized);
  if (needsTelegram && typeof window !== "undefined") {
    const initData = getTelegramInitData();
    if (initData) headers.set("X-Telegram-Init-Data", initData);
  } else {
    headers.delete("X-Telegram-Init-Data");
  }

  const method = (init.method || "GET").toUpperCase();
  const canTimeout =
    typeof window !== "undefined" &&
    method === "GET" &&
    typeof AbortSignal !== "undefined" &&
    typeof AbortSignal.timeout === "function";
  const signal = init.signal ?? (canTimeout ? AbortSignal.timeout(28_000) : undefined);

  const doFetch = () =>
    fetch(`${getApiBase()}${normalized}`, {
      ...init,
      signal,
      headers,
      credentials: "include",
      cache: "no-store",
    });

  try {
    let res = await doFetch();
    if (res.status === 401 && !init.skipAuthRefresh && !normalized.startsWith("/auth")) {
      if (await ensureSession()) {
        res = await doFetch();
      }
      if (res.status === 401 && (await ensureSession({ force: true }))) {
        res = await doFetch();
      }
      if (res.status === 401) {
        markSessionExpired();
      }
    }
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      const code = data.code || "REQUEST_FAILED";
      if (code === "CUSTOMER_BLOCKED") {
        markCustomerBlocked();
      }
      throw new ClientApiError(
        code,
        data.client_message || data.detail || "",
        res.status,
      );
    }
    if (res.status === 204) return undefined as T;
    return res.json();
  } catch (error) {
    if (error instanceof ClientApiError) throw error;
    throw new ClientApiError("NETWORK_ERROR", "", 0);
  }
}
