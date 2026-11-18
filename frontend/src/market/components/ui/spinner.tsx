"use client";

import { useEffect, useRef } from "react";

import { cn } from "@/market/lib/cn";

/** JS-driven rotate — survives flaky CSS animators (same approach as StarPay). */
function useSpin(periodMs = 1150) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const deg = (((now - start) % periodMs) / periodMs) * 360;
      node.style.transform = `rotate(${deg}deg)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [periodMs]);

  return ref;
}

/** Compact spinner for buttons — thick arc, fast morph. */
export function Spinner({
  size = 56,
  className,
  label = "Loading",
}: {
  size?: number;
  className?: string;
  label?: string;
}) {
  const spinRef = useSpin(1150);

  return (
    <div
      ref={spinRef}
      className={cn("niko-btn-spinner", className)}
      style={{ width: size, height: size }}
      aria-label={label}
      role="status"
    >
      <svg width={size} height={size} viewBox="0 0 56 56" fill="none" aria-hidden>
        <circle
          className="niko-btn-spinner__track"
          cx="28"
          cy="28"
          r="22"
          stroke="currentColor"
          strokeWidth="5"
          strokeOpacity="0.18"
        />
        <circle
          className="niko-btn-spinner__arc"
          cx="28"
          cy="28"
          r="22"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

/**
 * Infinite-scroll / page-footer loader — thin dual ring, gold sweep, slower breath.
 * Distinct from button spinner so load-more feels editorial, not form-busy.
 */
export function PaginationSpinner({
  className,
  label = "Loading more",
}: {
  className?: string;
  label?: string;
}) {
  const spinRef = useSpin(2200);

  return (
    <div className={cn("niko-page-spinner", className)} aria-label={label} role="status">
      <div ref={spinRef} className="niko-page-spinner__wheel">
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden>
          <circle className="niko-page-spinner__track" cx="20" cy="20" r="15.5" />
          <circle className="niko-page-spinner__arc" cx="20" cy="20" r="15.5" />
          <circle className="niko-page-spinner__accent" cx="20" cy="20" r="9.5" />
        </svg>
      </div>
    </div>
  );
}
