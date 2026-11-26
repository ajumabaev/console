"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Cover } from "@/market/components/media/cover";
import { cn } from "@/market/lib/cn";
import { dictionaries } from "@/market/lib/i18n";
import { isGallerySlideNear, warmGalleryAround } from "@/market/lib/prefetch-product";
import type { GalleryShot } from "@/market/lib/product";
import { useClientLocale } from "@/market/lib/use-client-locale";

const SWIPE_PX = 48;
const SWIPE_VELOCITY = 0.4;

/**
 * PDP hero gallery — one photo at a time, horizontal finger swipe.
 * Mounts only nearby Covers; quietly prefetches +1/+2 ahead so swipes stay hot.
 */
export function ProductGalleryCarousel({
  shots,
  productSlug,
  onOpen,
}: {
  shots: GalleryShot[];
  productSlug: string;
  onOpen: (index: number) => void;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const [index, setIndex] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [width, setWidth] = useState(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const startTsRef = useRef(0);
  const dragXRef = useRef(0);
  const axisRef = useRef<"x" | "y" | null>(null);
  const indexRef = useRef(0);
  const count = shots.length;
  indexRef.current = index;

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const sync = () => setWidth(el.clientWidth || window.innerWidth);
    sync();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(sync) : null;
    ro?.observe(el);
    window.addEventListener("resize", sync);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", sync);
    };
  }, []);

  useEffect(() => {
    setIndex(0);
    setDragX(0);
    dragXRef.current = 0;
  }, [productSlug]);

  // Current + neighbors stay warm; +2 ahead loads quietly for the next swipe.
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
      const clamped = Math.max(0, Math.min(count - 1, next));
      setIndex(clamped);
      setDragX(0);
      dragXRef.current = 0;
    },
    [count],
  );

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || count <= 1) return;

    const urls = () => shots.map((s) => s.url);

    const onStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      const touch = event.touches[0]!;
      startXRef.current = touch.clientX;
      startYRef.current = touch.clientY;
      startTsRef.current = performance.now();
      dragXRef.current = 0;
      axisRef.current = null;
      setDragging(true);
      setDragX(0);
      warmGalleryAround(urls(), indexRef.current, { ahead: 2, behind: 1 });
    };

    const onMove = (event: TouchEvent) => {
      if (axisRef.current === "y") return;
      const touch = event.touches[0];
      if (!touch) return;
      const dx = touch.clientX - startXRef.current;
      const dy = touch.clientY - startYRef.current;
      if (axisRef.current == null) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        axisRef.current = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
        if (axisRef.current === "y") {
          setDragging(false);
          setDragX(0);
          dragXRef.current = 0;
          return;
        }
        const toward = indexRef.current + (dx < 0 ? 1 : -1);
        warmGalleryAround(urls(), toward, { ahead: 1, behind: 0 });
      }
      event.preventDefault();
      dragXRef.current = dx;
      setDragX(dx);
    };

    const onEnd = () => {
      if (axisRef.current !== "x") {
        setDragging(false);
        axisRef.current = null;
        return;
      }
      const dx = dragXRef.current;
      const elapsed = Math.max(16, performance.now() - startTsRef.current);
      const velocity = Math.abs(dx) / elapsed;
      setDragging(false);
      axisRef.current = null;
      if (Math.abs(dx) >= SWIPE_PX || velocity >= SWIPE_VELOCITY) {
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
  }, [count, goTo, shots]);

  if (count === 0) {
    return <div className="aspect-square bg-stone" aria-hidden />;
  }

  const slideW = width || 390;
  const offset = -index * slideW + dragX;

  return (
    <div className="relative">
      <div
        ref={viewportRef}
        className="sb-fade-bottom relative aspect-square w-full overflow-hidden bg-stone touch-pan-y"
        role="region"
        aria-roledescription="carousel"
        aria-label={t.viewProductMedia}
      >
        <div
          className={cn(
            "flex h-full",
            dragging ? "transition-none" : "transition-transform duration-300 ease-out",
          )}
          style={{
            width: slideW * count,
            transform: `translate3d(${offset}px, 0, 0)`,
          }}
        >
          {shots.map((shot, i) => {
            const near = isGallerySlideNear(i, index, count, 1);
            return (
              <button
                key={shot.url}
                type="button"
                className={cn(
                  "relative h-full shrink-0 border-0 p-0 text-left",
                  i === 0 ? "bg-transparent" : "bg-stone",
                )}
                style={{ width: slideW }}
                aria-label={t.viewProductMedia}
                onClick={() => {
                  if (Math.abs(dragXRef.current) > 8) return;
                  onOpen(i);
                }}
              >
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
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {count > 1 ? (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center"
          aria-hidden
        >
          <div className="flex items-center gap-1.5 rounded-full bg-[var(--card-bg)] p-1 sb-elev-card">
            {shots.map((shot, i) => (
              <span
                key={shot.url}
                className={cn(
                  "h-2 shrink-0 rounded-full transition-[width,background-color] duration-300",
                  i === index ? "w-5 bg-gold" : "aspect-square w-2 bg-ink/20",
                )}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
