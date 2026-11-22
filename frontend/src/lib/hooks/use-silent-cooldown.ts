"use client";

import { useCallback, useRef } from "react";

/** Client-side throttle — clicks are ignored until the window elapses (no disabled UI). */
export function useSilentCooldown(defaultMs: number) {
  const untilRef = useRef(0);

  const isOpen = useCallback(() => Date.now() >= untilRef.current, []);

  const arm = useCallback(
    (ms: number = defaultMs) => {
      untilRef.current = Date.now() + ms;
    },
    [defaultMs],
  );

  return { isOpen, arm };
}