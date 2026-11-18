"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Query keys that must never remain in the address bar (credentials / PII). */
const SENSITIVE_KEYS = [
  "password",
  "confirmPassword",
  "confirm_password",
  "phone",
  "phone_e164",
  "token",
  "otp",
  "code",
] as const;

/**
 * If a native form GET leaked credentials into the URL, strip them via History API.
 * Avoids Next `router.replace` before App Router init (Fast Refresh / HMR).
 * Proxy already redirects away sensitive query; this is a client belt-and-suspenders.
 */
export function ScrubSensitiveQuery() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    let dirty = false;
    const next = new URLSearchParams(searchParams.toString());
    for (const key of SENSITIVE_KEYS) {
      if (next.has(key)) {
        next.delete(key);
        dirty = true;
      }
    }
    if (!dirty) return;
    const qs = next.toString();
    const clean = qs ? `${pathname}?${qs}` : pathname;
    window.history.replaceState(window.history.state, "", clean);
  }, [pathname, searchParams]);

  return null;
}
