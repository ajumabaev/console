"use client";

import { useEffect, type RefObject } from "react";

/**
 * Map mouse wheel to the hovered overflow scroller (vertical or horizontal)
 * so the page doesn't steal scroll while the cursor is over the panel.
 */
export function useOverflowWheelScroll(
  ref: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const onWheel = (event: WheelEvent) => {
      const canY = el.scrollHeight > el.clientHeight + 1;
      const canX = el.scrollWidth > el.clientWidth + 1;
      if (!canY && !canX) return;

      if (canY) {
        const max = el.scrollHeight - el.clientHeight;
        const next = el.scrollTop + event.deltaY;
        if (
          (event.deltaY < 0 && el.scrollTop > 0) ||
          (event.deltaY > 0 && el.scrollTop < max)
        ) {
          event.preventDefault();
          el.scrollTop = Math.max(0, Math.min(max, next));
        }
        return;
      }

      const delta =
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY;
      const max = el.scrollWidth - el.clientWidth;
      const next = el.scrollLeft + delta;
      if (
        (delta < 0 && el.scrollLeft > 0) ||
        (delta > 0 && el.scrollLeft < max)
      ) {
        event.preventDefault();
        el.scrollLeft = Math.max(0, Math.min(max, next));
      }
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });
}
