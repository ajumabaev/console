"use client";

import { useEffect } from "react";

import { patchMe } from "@/lib/api-queries";
import {
  buildPreferencePatch,
  preferenceFingerprint,
} from "@/lib/preference-sync";
import { clientTimezone } from "@/lib/preferences";
import { QUERY_KEYS, peekQueryCache, writeQueryCache } from "@/lib/query-cache";
import type { MeShellResponse } from "@/types/api";
import type { Locale } from "@/types/landing";

const PREF_STORAGE_KEY = "storebox:pref";
const PREF_FAIL_KEY = "storebox:pref_fail";
const PREF_FAIL_COOLDOWN_MS = 60_000;

function readSession(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSession(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

type PreferenceSyncProps = {
  locale: Locale;
  timezone?: string | null;
  userLocale?: string | null;
  enabled?: boolean;
};

/** Debounced client→server timezone/locale sync while dashboard is open. */
export function PreferenceSync({
  locale,
  timezone,
  userLocale,
  enabled = true,
}: PreferenceSyncProps) {
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const sync = async () => {
      const patch = buildPreferencePatch(
        { timezone, locale: userLocale },
        { locale },
      );
      if (!patch) {
        const tz = clientTimezone().trim();
        if (tz) writeSession(PREF_STORAGE_KEY, preferenceFingerprint({ timezone: tz }));
        return;
      }

      const fingerprint = preferenceFingerprint(patch);
      if (readSession(PREF_STORAGE_KEY) === fingerprint) return;

      const failedAt = Number(readSession(PREF_FAIL_KEY) || "0");
      if (failedAt && Date.now() - failedAt < PREF_FAIL_COOLDOWN_MS) return;

      try {
        const next = await patchMe(patch);
        if (cancelled) return;
        writeSession(PREF_STORAGE_KEY, fingerprint);
        const cached = peekQueryCache<MeShellResponse>(QUERY_KEYS.meShell);
        if (cached) {
          writeQueryCache(QUERY_KEYS.meShell, {
            ...cached,
            locale: next.locale,
            timezone: next.timezone,
          });
        }
      } catch {
        if (!cancelled) writeSession(PREF_FAIL_KEY, String(Date.now()));
      }
    };

    void sync();
    const onVisible = () => {
      if (document.visibilityState === "visible") void sync();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, locale, timezone, userLocale]);

  return null;
}
