"use client";

import { CaretLeft, CaretRight, X } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Cover } from "@/market/components/media/cover";
import { cn } from "@/market/lib/cn";
import { dictionaries } from "@/market/lib/i18n";
import { isGallerySlideNear, warmGalleryAround } from "@/market/lib/prefetch-product";
import type { GalleryShot } from "@/market/lib/product";
import { useClientLocale } from "@/market/lib/use-client-locale";

export const MEDIA_ENTER_MS = 90;
export const MEDIA_LEAVE_MS = 180;

const SWIPE_PX = 56;
/** px per ms — short horizontal flick changes slide. */
const SWIPE_VELOCITY = 0.45;
const MOBILE_MQ = "(max-width: 767px)";

function clampIndex(index: number, length: number) {
  if (length <= 0) return 0;
  return Math.max(0, Math.min(length - 1, index));
}

function parseMediaIndex(raw: string | null | undefined, length: number) {
  const n = Number.parseInt(raw || "0", 10);
  if (!Number.isFinite(n)) return 0;
  return clampIndex(n, length);
}

function replaceMediaIndex(index: number) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (index <= 0) url.searchParams.delete("i");
  else url.searchParams.set("i", String(index));
  const next = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState(window.history.state, "", next);
}

function useIsMobile() {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MQ);
    const sync = () => setMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return mobile;
}

const controlClass =
  "inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--card-bg)] text-ink sb-elev-card transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/35";

/**
 * Fullscreen product gallery — soft URL overlay (like search) or hard /media page.
 * Fade open/close; index synced via ?i= replaceState (no remount).
 * Mobile: horizontal swipe with finger-follow; desktop: icon buttons.
 */
export function ProductMediaView({
  shots,
  initialIndex = 0,
  overlay = false,
  onDismiss,
}: {
  shots: GalleryShot[];
  initialIndex?: number;
  overlay?: boolean;
  onDismiss: () => void;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const mobile = useIsMobile();
  const [index, setIndex] = useState(() => clampIndex(initialIndex, shots.length));
  const [sheetOpen, setSheetOpen] = useState(!overlay);
  const [ready, setReady] = useState(!overlay);
  const [leaving, setLeaving] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [viewportW, setViewportW] = useState(0);
  const [viewportH, setViewportH] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const startTsRef = useRef(0);
  const dragXRef = useRef(0);
  const axisRef = useRef<"x" | "y" | null>(null);
  const indexRef = useRef(index);
  const leavingRef = useRef(leaving);
  const mobileRef = useRef(mobile);
  const countRef = useRef(shots.length);
  indexRef.current = index;
  leavingRef.current = leaving;
  mobileRef.current = mobile;
  countRef.current = shots.length;

  const count = shots.length;
  const width = viewportW || (typeof window !== "undefined" ? window.innerWidth : 390);
  // The photo is a full-width square, so its left/right edges always touch the screen.
  // Top/bottom edges are free (and should dissolve) only when the screen is taller than the photo.
  const fadeY = viewportH > width;

  // Keep current ± neighbors mounted-hot; quietly prefetch +2 ahead.
  useEffect(() => {
    if (shots.length === 0) return;
    warmGalleryAround(
      shots.map((s) => s.url),
      index,
      { ahead: 2, behind: 1 },
    );
  }, [index, shots]);

  const goTo = useCallback(
    (next: number) => {
      if (count <= 0) return;
      const clamped = clampIndex(next, count);
      setIndex(clamped);
      replaceMediaIndex(clamped);
      setDragX(0);
      dragXRef.current = 0;
    },
    [count],
  );

  const dismiss = useCallback(() => {
    if (leaving) return;
    if (!overlay) {
      onDismiss();
      return;
    }
    const reduced =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      onDismiss();
      return;
    }
    setReady(false);
    setLeaving(true);
    window.setTimeout(() => onDismiss(), MEDIA_LEAVE_MS);
  }, [leaving, onDismiss, overlay]);

  useEffect(() => {
    if (!overlay) return;
    setSheetOpen(false);
    setReady(false);
    setLeaving(false);
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        setSheetOpen(true);
        window.setTimeout(() => setReady(true), MEDIA_ENTER_MS);
      });
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [overlay]);

  useEffect(() => {
    setIndex(clampIndex(initialIndex, shots.length));
  }, [initialIndex, shots.length]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    const sync = () => {
      setViewportW(window.innerWidth);
      setViewportH(window.innerHeight);
    };
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        dismiss();
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goTo(indexRef.current - 1);
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        goTo(indexRef.current + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dismiss, goTo]);

  // Non-passive touch listeners so horizontal swipe can preventDefault (Telegram WebView).
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const onStart = (event: TouchEvent) => {
      if (!mobileRef.current || countRef.current < 2 || leavingRef.current) return;
      const touch = event.touches[0];
      if (!touch) return;
      startXRef.current = touch.clientX;
      startYRef.current = touch.clientY;
      startTsRef.current = performance.now();
      dragXRef.current = 0;
      axisRef.current = null;
      setDragging(true);
      setDragX(0);
      warmGalleryAround(
        shots.map((s) => s.url),
        indexRef.current,
        { ahead: 2, behind: 1 },
      );
    };

    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch) return;
      // Ignore moves that never started a gesture (e.g. after vertical cancel).
      if (axisRef.current === "y") return;
      const dx = touch.clientX - startXRef.current;
      const dy = touch.clientY - startYRef.current;
      if (axisRef.current == null) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        axisRef.current = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
        if (axisRef.current === "y") {
          setDragging(false);
          setDragX(0);
          dragXRef.current = 0;
          return;
        }
      }
      if (axisRef.current !== "x") return;
      event.preventDefault();
      dragXRef.current = dx;
      setDragX(dx);
    };

    const onEnd = () => {
      if (axisRef.current !== "x" && dragXRef.current === 0) {
        setDragging(false);
        axisRef.current = null;
        return;
      }
      const dx = dragXRef.current;
      const axis = axisRef.current;
      const elapsed = Math.max(16, performance.now() - startTsRef.current);
      const velocity = Math.abs(dx) / elapsed;
      setDragging(false);
      axisRef.current = null;
      if (axis === "x" && (Math.abs(dx) >= SWIPE_PX || velocity >= SWIPE_VELOCITY)) {
        goTo(indexRef.current + (dx < 0 ? 1 : -1));
        return;
      }
      setDragX(0);
      dragXRef.current = 0;
    };

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, [goTo, shots]);

  if (count === 0) return null;

  const offset = -index * width + (dragging || dragX !== 0 ? dragX : 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.viewProductMedia}
      className={cn(
        "niko-media-sheet fixed inset-0 z-[75] bg-stone",
        overlay ? undefined : "is-page",
        sheetOpen && "is-open",
        ready && "is-ready",
        leaving && "is-leaving",
      )}
    >
      <div
        ref={trackRef}
        className={cn(
          "absolute inset-0 overflow-hidden",
          dragging ? "niko-media-dragging touch-none" : "touch-pan-y",
        )}
      >
        <div
          className="flex h-full"
          style={{
            width: `${count * width}px`,
            transform: `translate3d(${offset}px, 0, 0)`,
            transition: dragging ? "none" : "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          {shots.map((shot, i) => {
            const near = isGallerySlideNear(i, index, count, 1);
            return (
              <div
                key={shot.url}
                className="relative flex h-full shrink-0 items-center justify-center"
                style={{ width }}
              >
                <div className={cn("relative aspect-square w-full", fadeY && "sb-fade-y")}>
                  {near ? (
                    <Cover
                      src={shot.url}
                      variants={shot.variants}
                      preset="pdp"
                      alt={shot.alt}
                      priority={i === index}
                      sizes="100vw"
                      quality={90}
                      filtered
                      className="object-cover"
                    />
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        aria-label={t.closeDrawer}
        className={cn(controlClass, "absolute right-4 top-[max(1rem,env(safe-area-inset-top))] z-10 sm:right-6")}
        onClick={dismiss}
      >
        <X weight="bold" size={18} />
      </button>

      {count > 1 ? (
        <>
          <button
            type="button"
            aria-label={t.previousImage}
            disabled={index <= 0}
            className={cn(
              controlClass,
              "absolute left-4 top-1/2 z-10 hidden -translate-y-1/2 md:inline-flex sm:left-6",
              index <= 0 && "pointer-events-none opacity-35",
            )}
            onClick={() => goTo(index - 1)}
          >
            <CaretLeft weight="bold" size={18} />
          </button>
          <button
            type="button"
            aria-label={t.nextImage}
            disabled={index >= count - 1}
            className={cn(
              controlClass,
              "absolute right-4 top-1/2 z-10 hidden -translate-y-1/2 md:inline-flex sm:right-6",
              index >= count - 1 && "pointer-events-none opacity-35",
            )}
            onClick={() => goTo(index + 1)}
          >
            <CaretRight weight="bold" size={18} />
          </button>
        </>
      ) : null}

      {count > 1 ? (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-10 flex justify-center px-6"
        >
          <div
            className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-[var(--card-bg)] p-1 sb-elev-card"
            role="tablist"
            aria-label={t.viewProductMedia}
          >
            {shots.map((shot, i) => {
              const active = i === index;
              return (
                <button
                  key={shot.url}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`${i + 1} / ${count}`}
                  className={cn(
                    "h-2 shrink-0 rounded-full border-0 p-0 transition-[width,background-color] duration-300",
                    active ? "w-5 bg-gold" : "aspect-square w-2 bg-ink/20",
                  )}
                  onClick={() => goTo(i)}
                />
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export { parseMediaIndex };
