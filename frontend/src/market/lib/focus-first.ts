"use client";

import { useEffect, type RefObject } from "react";

const FIELD_SELECTORS = [
  'input:not([disabled]):not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"])',
  "textarea:not([disabled])",
  "select:not([disabled])",
  '[role="radio"][aria-checked="true"]:not([disabled]):not([aria-disabled="true"])',
  '[role="radio"]:not([disabled]):not([aria-disabled="true"])',
  "[data-focus-first]",
  'button[type="submit"]:not([disabled])',
] as const;

/** Focus the first meaningful field inside a panel (search / auth / settings pattern). */
export function focusFirstField(root: ParentNode | null | undefined) {
  if (!root) return false;
  for (const selector of FIELD_SELECTORS) {
    const el = root.querySelector<HTMLElement>(selector);
    if (!el) continue;
    el.focus({ preventScroll: true });
    return true;
  }
  return false;
}

/**
 * When `active` and `key` change, focus the first field in `rootRef`.
 * Double-rAF + short delay so focus lands after drawer/step paint (same idea as search overlay).
 */
export function useFocusFirstField(
  rootRef: RefObject<HTMLElement | null>,
  active: boolean,
  key: string | number | boolean | null | undefined,
) {
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      focusFirstField(rootRef.current);
    };
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(run);
    });
    const timer = window.setTimeout(run, 40);
    return () => {
      cancelled = true;
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
      window.clearTimeout(timer);
    };
  }, [active, key, rootRef]);
}
