import { getCurrentLocale } from "@/market/lib/locale-preference";
import { normalizeApiPath } from "@/market/lib/api-path";
import { DESIGN_MOCK_PASSTHROUGH, designMockFetch } from "@/market/lib/design-mock-api";
import { isDesignMode } from "@/market/lib/design-mode";
import { markSessionExpired } from "@/market/lib/session-expired-store";
import { getActiveStoreSlug } from "@/market/lib/store-slug";
import { getTelegramInitData } from "@/market/lib/telegram-webapp";

export { normalizeApiPath } from "@/market/lib/api-path";

const API_PREFIX = "/api";

function getApiBase(): string {
  if (typeof window === "undefined") {
    return process.env.API_INTERNAL_URL || `http://127.0.0.1:8000${API_PREFIX}`;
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
        const res = await fetch(`${getApiBase()}/auth/telegram`, {
          method: "POST",
          credentials: "include",
          cache: "no-store",
          signal: AbortSignal.timeout(12_000),
          headers: {
            "Content-Type": "application/json",
            "X-Telegram-Init-Data": initData,
            "Accept-Language": getCurrentLocale(),
            "X-Locale": getCurrentLocale(),
          },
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
  if (preferTelegram) {
    if (await tryTelegramReauth(2500)) return true;
    return tryRefreshSession();
  }
  if (await tryRefreshSession()) return true;
  return tryTelegramReauth(2500);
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
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (typeof window !== "undefined") {
    const locale = getCurrentLocale();
    headers.set("Accept-Language", locale);
    headers.set("X-Locale", locale);
  }
  const storeSlug = getActiveStoreSlug();
  if (storeSlug) {
    headers.set("X-Store-Slug", storeSlug);
  }

  if ((normalized.includes("/auth/telegram") || normalized === "/me") && typeof window !== "undefined") {
    const initData = getTelegramInitData();
    if (initData) headers.set("X-Telegram-Init-Data", initData);
  } else {
    headers.delete("X-Telegram-Init-Data");
  }

  const doFetch = () =>
    fetch(`${getApiBase()}${normalized}`, {
      ...init,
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
      throw new ClientApiError(data.code || "REQUEST_FAILED", data.client_message || "", res.status);
    }
    if (res.status === 204) return undefined as T;
    return res.json();
  } catch (error) {
    if (error instanceof ClientApiError) throw error;
    throw new ClientApiError("NETWORK_ERROR", "", 0);
  }
}
