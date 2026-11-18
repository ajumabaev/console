/**
 * Sync device timezone (+ optional locale) onto the user profile.
 * Caller rate-limits with sessionStorage fingerprint (NikoVella pattern).
 */

import { isLocale } from "@/lib/locale";
import { clientTimezone, isPlaceholderTimezone } from "@/lib/preferences";
import type { Locale } from "@/types/landing";

export type PreferencePatch = {
  timezone?: string;
  locale?: Locale;
};

export function buildPreferencePatch(user: {
  timezone?: string | null;
  locale?: string | null;
}, opts?: { locale?: Locale | null }): PreferencePatch | null {
  const patch: PreferencePatch = {};
  const deviceTz = clientTimezone().trim();
  const serverTz = (user.timezone || "").trim();

  if (deviceTz && !isPlaceholderTimezone(deviceTz)) {
    if (isPlaceholderTimezone(serverTz) || serverTz !== deviceTz) {
      patch.timezone = deviceTz;
    }
  }

  const uiLocale = opts?.locale;
  if (uiLocale && isLocale(uiLocale)) {
    const serverLocale = (user.locale || "").trim().toLowerCase();
    if (serverLocale !== uiLocale) {
      patch.locale = uiLocale;
    }
  }

  return Object.keys(patch).length ? patch : null;
}

export function preferenceFingerprint(patch: PreferencePatch): string {
  return `${patch.timezone || ""}|${patch.locale || ""}`;
}
