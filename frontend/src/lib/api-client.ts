import { clearAuthSessionCookie } from "@/lib/auth-session";
import {
  dashboardScreenshotMockFetch,
  DASHBOARD_SCREENSHOT_PASSTHROUGH,
} from "@/lib/dashboard-screenshot-mock";
import { isOpsMockClient, opsMockResponse } from "@/lib/ops-mock";
import { isDashboardScreenshotClient } from "@/lib/dashboard-screenshot";
import { getStoreboxDeviceId, STOREBOX_DEVICE_HEADER } from "@/lib/device-id";
import { getReportingTimezone } from "@/lib/reporting-timezone";
import type { ApiErrorBody } from "@/types/api";
import {
  DEFAULT_LOCALE,
  getLocaleFromPathname,
  localizePath,
} from "@/lib/locale";

export class ApiError extends Error {
  readonly detail: string;
  readonly code: string;
  readonly status: number;

  constructor(detail: string, code: string, status: number) {
    super(detail);
    this.name = "ApiError";
    this.detail = detail;
    this.code = code;
    this.status = status;
  }
}

type ApiFetchOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
  /** Skip single refresh+retry on 401 (used for refresh itself and auth forms). */
  skipAuthRefresh?: boolean;
};

function trimTrailingSlash(url: string): string {
  return url.replace(/\/$/, "");
}

/** Origin only — strip accidental `/api` suffix so paths stay `/api/...` once. */
function normalizeApiOrigin(url: string): string {
  return trimTrailingSlash(url).replace(/\/api$/i, "");
}

/**
 * Browser: relative `/api` (Next rewrite) unless `NEXT_PUBLIC_API_URL` is absolute.
 * Server: `API_INTERNAL_URL` → `API_PROXY_TARGET` → `NEXT_PUBLIC_API_URL` → `http://127.0.0.1:8000`.
 */
export function getApiOrigin(): string {
  if (typeof window === "undefined") {
    const internal =
      process.env.API_INTERNAL_URL ||
      process.env.API_PROXY_TARGET ||
      process.env.NEXT_PUBLIC_API_URL ||
      "http://127.0.0.1:8000";
    return normalizeApiOrigin(internal);
  }
  const publicUrl = process.env.NEXT_PUBLIC_API_URL;
  if (publicUrl && /^https?:\/\//i.test(publicUrl)) {
    return normalizeApiOrigin(publicUrl);
  }
  return "";
}

/** Normalize to `/api/...` path. */
export function normalizeApiPath(path: string): string {
  if (path.startsWith("/api/")) return path;
  if (path.startsWith("api/")) return `/${path}`;
  if (path.startsWith("/")) return `/api${path}`;
  return `/api/${path}`;
}

function apiUrl(path: string): string {
  return `${getApiOrigin()}${normalizeApiPath(path)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseErrorBody(data: unknown): ApiErrorBody {
  if (!isRecord(data)) {
    return { detail: "", code: "REQUEST_FAILED" };
  }
  const detail =
    typeof data.detail === "string" && data.detail.trim()
      ? data.detail.trim()
      : "";
  const code =
    typeof data.code === "string" && data.code.trim()
      ? data.code.trim()
      : "REQUEST_FAILED";
  return { detail, code };
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshSession(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(apiUrl("/api/auth/refresh"), {
          method: "POST",
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok) return false;
        const data: unknown = await res.json().catch(() => null);
        if (!isRecord(data)) return false;
        return data.ok === true;
      } catch {
        return false;
      }
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

function shouldAttemptRefresh(path: string, skip?: boolean): boolean {
  if (skip) return false;
  const normalized = normalizeApiPath(path);
  if (normalized.startsWith("/api/auth/")) return false;
  return true;
}

function redirectToLogin(): void {
  if (typeof window === "undefined") return;
  const { pathname, search } = window.location;
  if (pathname.includes("/login")) return;
  clearAuthSessionCookie();
  const locale = getLocaleFromPathname(pathname) ?? DEFAULT_LOCALE;
  const next = encodeURIComponent(`${pathname}${search}`);
  window.location.assign(
    localizePath(`/login?next=${next}&reason=auth`, locale),
  );
}

export async function apiFetch<T>(
  path: string,
  init: ApiFetchOptions = {},
): Promise<T> {
  if (typeof window !== "undefined" && isOpsMockClient()) {
    const mocked = opsMockResponse<T>(normalizeApiPath(path), (init.method || "GET").toUpperCase());
    if (mocked !== null) return mocked;
  }

  if (typeof window !== "undefined" && isDashboardScreenshotClient()) {
    const mocked = dashboardScreenshotMockFetch<T>(path, init);
    if (mocked !== DASHBOARD_SCREENSHOT_PASSTHROUGH) {
      return mocked;
    }
  }

  const { body, skipAuthRefresh, headers: initHeaders, ...rest } = init;
  const headers = new Headers(initHeaders);
  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;

  if (body !== undefined && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  if (typeof window !== "undefined" && !headers.has("X-Timezone")) {
    const tz = getReportingTimezone();
    if (tz) headers.set("X-Timezone", tz);
  }
  if (typeof window !== "undefined" && !headers.has(STOREBOX_DEVICE_HEADER)) {
    headers.set(STOREBOX_DEVICE_HEADER, getStoreboxDeviceId());
  }

  const doFetch = () =>
    fetch(apiUrl(path), {
      ...rest,
      headers,
      credentials: "include",
      cache: "no-store",
      body:
        body === undefined
          ? undefined
          : isFormData
            ? (body as FormData)
            : JSON.stringify(body),
    });

  let res: Response;
  try {
    res = await doFetch();
  } catch {
    throw new ApiError("", "NETWORK_ERROR", 0);
  }

  if (res.status === 401 && shouldAttemptRefresh(path, skipAuthRefresh)) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      try {
        res = await doFetch();
      } catch {
        throw new ApiError("", "NETWORK_ERROR", 0);
      }
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const data: unknown = await res.json().catch(() => null);

  if (!res.ok) {
    const err = parseErrorBody(data);
    if (
      res.status === 401 &&
      typeof window !== "undefined" &&
      !skipAuthRefresh
    ) {
      redirectToLogin();
    }
    throw new ApiError(err.detail, err.code, res.status);
  }

  return data as T;
}

function applyBrowserApiHeaders(headers: Headers): void {
  if (typeof window === "undefined") return;
  if (!headers.has("X-Timezone")) {
    const tz = getReportingTimezone();
    if (tz) headers.set("X-Timezone", tz);
  }
  if (!headers.has(STOREBOX_DEVICE_HEADER)) {
    headers.set(STOREBOX_DEVICE_HEADER, getStoreboxDeviceId());
  }
}

/**
 * Authenticated GET returning a Blob (images, attachments). Uses apiUrl + session refresh.
 */
export async function apiFetchBlob(
  path: string,
  init: ApiFetchOptions & { accept?: string } = {},
): Promise<Blob> {
  const {
    accept,
    skipAuthRefresh,
    headers: initHeaders,
    body: _body,
    ...rest
  } = init;
  const headers = new Headers(initHeaders);
  if (!headers.has("Accept")) {
    headers.set(
      "Accept",
      accept ?? "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
    );
  }
  applyBrowserApiHeaders(headers);

  const doFetch = () =>
    fetch(apiUrl(path), {
      ...rest,
      method: rest.method ?? "GET",
      headers,
      credentials: "include",
      cache: "no-store",
    });

  let res: Response;
  try {
    res = await doFetch();
  } catch {
    throw new ApiError("", "NETWORK_ERROR", 0);
  }

  if (res.status === 401 && shouldAttemptRefresh(path, skipAuthRefresh)) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      try {
        res = await doFetch();
      } catch {
        throw new ApiError("", "NETWORK_ERROR", 0);
      }
    }
  }

  if (!res.ok) {
    const data: unknown = await res.json().catch(() => null);
    const err = parseErrorBody(data);
    throw new ApiError(
      err.detail || "Request failed",
      err.code,
      res.status,
    );
  }

  const buffer = await res.arrayBuffer();
  const headerType =
    (res.headers.get("Content-Type") || "").split(";")[0]?.trim() ?? "";
  const sniffed = sniffImageMime(buffer);
  const type =
    sniffed ||
    (headerType.startsWith("image/") ? headerType : "") ||
    "image/jpeg";
  if (!type.startsWith("image/")) {
    throw new ApiError(
      "Could not load image",
      "RECEIPT_NOT_FOUND",
      res.status,
    );
  }
  return new Blob([buffer], { type });
}

function parseFilenameFromDisposition(header: string): string | null {
  const value = (header || "").trim();
  if (!value) return null;
  const star = /filename\*=UTF-8''([^;]+)/i.exec(value);
  if (star?.[1]) {
    try {
      return decodeURIComponent(star[1].trim());
    } catch {
      return star[1].trim();
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(value);
  return plain?.[1]?.trim() || null;
}

export function extensionFromMime(mime: string): string {
  const m = (mime || "").split(";")[0]?.trim().toLowerCase() ?? "";
  switch (m) {
    case "application/pdf":
      return "pdf";
    case "image/jpeg":
    case "image/jpg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/svg+xml":
      return "svg";
    case "image/gif":
      return "gif";
    default:
      return "";
  }
}

/**
 * Authenticated GET for downloads (PDF, SVG, any MIME). Uses response Content-Type
 * and Content-Disposition — does not coerce non-images to JPEG.
 */
export async function apiFetchAttachment(
  path: string,
  init: ApiFetchOptions = {},
): Promise<{ blob: Blob; filename: string | null; contentType: string }> {
  const { skipAuthRefresh, headers: initHeaders, body: _body, ...rest } = init;
  const headers = new Headers(initHeaders);
  if (!headers.has("Accept")) {
    headers.set("Accept", "*/*");
  }
  applyBrowserApiHeaders(headers);

  const doFetch = () =>
    fetch(apiUrl(path), {
      ...rest,
      method: rest.method ?? "GET",
      headers,
      credentials: "include",
      cache: "no-store",
    });

  let res: Response;
  try {
    res = await doFetch();
  } catch {
    throw new ApiError("", "NETWORK_ERROR", 0);
  }

  if (res.status === 401 && shouldAttemptRefresh(path, skipAuthRefresh)) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      try {
        res = await doFetch();
      } catch {
        throw new ApiError("", "NETWORK_ERROR", 0);
      }
    }
  }

  if (!res.ok) {
    const data: unknown = await res.json().catch(() => null);
    const err = parseErrorBody(data);
    throw new ApiError(err.detail || "Request failed", err.code, res.status);
  }

  const buffer = await res.arrayBuffer();
  const contentType =
    (res.headers.get("Content-Type") || "").split(";")[0]?.trim() ||
    "application/octet-stream";
  const filename =
    parseFilenameFromDisposition(res.headers.get("Content-Disposition") || "") ||
    null;
  const blob = new Blob([buffer], { type: contentType });
  return { blob, filename, contentType };
}

function sniffImageMime(buffer: ArrayBuffer): string | null {
  const b = new Uint8Array(buffer.byteLength >= 16 ? buffer.slice(0, 16) : buffer);
  if (b.length >= 2 && b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (
    b.length >= 8 &&
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47
  ) {
    return "image/png";
  }
  if (
    b.length >= 12 &&
    b[0] === 0x52 &&
    b[1] === 0x49 &&
    b[2] === 0x46 &&
    b[3] === 0x46 &&
    b[8] === 0x57 &&
    b[9] === 0x45 &&
    b[10] === 0x42 &&
    b[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

function mergeCookieHeader(
  cookieHeader: string,
  setCookies: string[],
): string {
  const jar = new Map<string, string>();
  for (const part of cookieHeader.split(";")) {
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
  return Array.from(jar.entries())
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
}

/** Server-side fetch forwarding the incoming Cookie jar to the backend. */
export async function apiFetchServer<T>(
  path: string,
  init: ApiFetchOptions = {},
): Promise<T> {
  const { cookies } = await import("next/headers");
  const jar = await cookies();
  let cookieHeader = jar
    .getAll()
    .map((entry) => `${entry.name}=${entry.value}`)
    .join("; ");

  const { body, headers: initHeaders, skipAuthRefresh, ...rest } = init;
  const headers = new Headers(initHeaders);
  if (cookieHeader) headers.set("Cookie", cookieHeader);
  if (body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  const doFetch = (cookie: string) => {
    const nextHeaders = new Headers(headers);
    if (cookie) nextHeaders.set("Cookie", cookie);
    else nextHeaders.delete("Cookie");
    return fetch(apiUrl(path), {
      ...rest,
      headers: nextHeaders,
      cache: "no-store",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  };

  let res: Response;
  try {
    res = await doFetch(cookieHeader);
  } catch {
    throw new ApiError("Network error", "NETWORK_ERROR", 0);
  }

  if (
    res.status === 401 &&
    shouldAttemptRefresh(path, skipAuthRefresh) &&
    cookieHeader.includes("storebox_refresh=")
  ) {
    try {
      const refreshRes = await fetch(apiUrl("/api/auth/refresh"), {
        method: "POST",
        headers: {
          Accept: "application/json",
          Cookie: cookieHeader,
        },
        cache: "no-store",
      });
      if (refreshRes.ok) {
        const setCookies =
          typeof refreshRes.headers.getSetCookie === "function"
            ? refreshRes.headers.getSetCookie()
            : [];
        if (setCookies.length > 0) {
          cookieHeader = mergeCookieHeader(cookieHeader, setCookies);
        }
        res = await doFetch(cookieHeader);
      }
    } catch {
      // Keep original 401 response.
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = parseErrorBody(data);
    throw new ApiError(err.detail, err.code, res.status);
  }
  return data as T;
}
