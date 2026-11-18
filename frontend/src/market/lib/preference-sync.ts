/**
 * Sync device timezone / coerce UZS onto the profile.
 *
 * - Timezone: update whenever the browser IANA zone differs (caller rate-limits).
 * - Currency: coerce to UZS if missing or non-UZS (shop is UZS-only).
 * - Locale: never auto-patched here (set once at Telegram create / Settings).
 */

import { updateMe, type AuthUser } from "@/market/lib/auth";
import { clientTimezone, isPlaceholderTimezone } from "@/market/lib/preferences";

export type PreferencePatch = {
  timezone?: string;
  preferred_currency?: string;
};

export function buildPreferencePatch(user: {
  preferred_currency?: string;
  timezone?: string;
}): PreferencePatch | null {
  const deviceTz = clientTimezone().trim();
  const serverTz = (user.timezone || "").trim();
  const serverCurrency = (user.preferred_currency || "").toUpperCase();
  const patch: PreferencePatch = {};

  if (deviceTz && !isPlaceholderTimezone(deviceTz)) {
    if (isPlaceholderTimezone(serverTz) || serverTz !== deviceTz) {
      patch.timezone = deviceTz;
    }
  }

  if (serverCurrency !== "UZS") {
    patch.preferred_currency = "UZS";
  }

  return Object.keys(patch).length ? patch : null;
}

/** Apply preference patch; returns updated user or null if nothing to do / failed upstream. */
export async function syncUserPreferences(user: AuthUser): Promise<AuthUser | null> {
  const patch = buildPreferencePatch(user);
  if (!patch) return null;
  return updateMe(patch);
}
