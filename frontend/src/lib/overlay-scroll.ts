import { useEffect, type RefObject } from "react";

/** Panels mark themselves with `data-dashboard-overlay` so page scroll can ignore them. */
export function isInsideDashboardOverlay(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest("[data-dashboard-overlay]"));
}

/**
 * Closes an overlay when the page (or any outer scroller) scrolls.
 * Scrolling inside `containRef` / `[data-dashboard-overlay]` stays open.
 */
export function useCloseOverlayOnPageScroll(
  open: boolean,
  onClose: () => void,
  containRef?: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    if (!open) return;

    const onScroll = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && containRef?.current?.contains(target)) return;
      if (isInsideDashboardOverlay(target)) return;
      onClose();
    };

    document.addEventListener("scroll", onScroll, true);
    return () => document.removeEventListener("scroll", onScroll, true);
  }, [open, onClose, containRef]);
}
