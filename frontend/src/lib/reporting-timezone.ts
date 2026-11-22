/** Effective IANA zone for dashboard reporting (device → profile sync). */

import { clientTimezone } from "@/lib/preferences";

let provider: (() => string | null) | null = null;

export function registerReportingTimezoneProvider(fn: (() => string | null) | null): void {
  provider = fn;
}

export function getReportingTimezone(): string {
  const fromProvider = provider?.()?.trim();
  if (fromProvider) return fromProvider;
  const fromDevice = clientTimezone().trim();
  if (fromDevice) return fromDevice;
  return "UTC";
}

export function reportingTimezoneQuery(): string {
  return getReportingTimezone();
}

/** Stable cache key segment (slashes encoded). */
export function reportingTimezoneCacheKey(): string {
  return encodeURIComponent(getReportingTimezone());
}