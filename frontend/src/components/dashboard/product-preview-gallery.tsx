"use client";

import { Image as ImageIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { MediaImg } from "@/components/dashboard/media-img";
import { cn } from "@/lib/cn";
import type { MediaVariants } from "@/lib/store-media-url";

const SWIPE_PX = 48;
const SWIPE_VELOCITY = 0.4;

type PreviewShot = {
  id: string;
  url: string;
  variants?: MediaVariants | null;
};

type ProductPreviewGalleryProps = {
  images: PreviewShot[];
  emptyLabel: string;
  className?: string;
};

/**
 * Square product preview gallery — one photo at a time.
 * Finger swipe + desktop mouse drag (Pointer Events).
 */
export function ProductPreviewGallery({
  images,
  emptyLabel,
  className,
}: ProductPreviewGalleryProps) {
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
  const activePointerRef = useRef<number | null>(null);
  const indexRef = useRef(0);
  const count = images.length;
  indexRef.current = index;

  const imageKey = images.map((item) => item.id).join("|");

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const sync = () => setWidth(el.clientWidth);
    sync();
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(sync) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [count]);

  useEffect(() => {
    setIndex(0);
    setDragX(0);
    dragXRef.current = 0;
  }, [imageKey]);

  useEffect(() => {
    if (count <= 0) {
      setIndex(0);
      return;
    }
    if (index >= count) setIndex(count - 1);
  }, [count, index]);

  const goTo = useCallback(
    (next: number) => {
      if (count <= 0) return;
      setIndex(Math.max(0, Math.min(count - 1, next)));
      setDragX(0);
      dragXRef.current = 0;
    },
    [count],
  );

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const clearNativeSelection = () => {
      const selection = window.getSelection?.();
      if (selection && selection.rangeCount > 0) selection.removeAllRanges();
    };

    const onSelectStart = (event: Event) => {
      event.preventDefault();
    };

    const blockMouseSelect = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button === 0) {
        event.preventDefault();
        clearNativeSelection();
      }
    };

    el.addEventListener("selectstart", onSelectStart);
    el.addEventListener("dragstart", onSelectStart);
    // Always block native image highlight; swipe listeners attach only when multi.
    el.addEventListener("pointerdown", blockMouseSelect);

    if (count <= 1) {
      return () => {
        el.removeEventListener("selectstart", onSelectStart);
        el.removeEventListener("dragstart", onSelectStart);
        el.removeEventListener("pointerdown", blockMouseSelect);
      };
    }

    const finish = () => {
      if (axisRef.current !== "x") {
        setDragging(false);
        axisRef.current = null;
        activePointerRef.current = null;
        return;
      }
      const dx = dragXRef.current;
      const elapsed = Math.max(16, performance.now() - startTsRef.current);
      const velocity = Math.abs(dx) / elapsed;
      setDragging(false);
      axisRef.current = null;
      activePointerRef.current = null;
      if (Math.abs(dx) >= SWIPE_PX || velocity >= SWIPE_VELOCITY) {
        goTo(indexRef.current + (dx < 0 ? 1 : -1));
        return;
      }
      setDragX(0);
      dragXRef.current = 0;
    };

    const onDown = (event: PointerEvent) => {
      if (activePointerRef.current != null) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      clearNativeSelection();
      activePointerRef.current = event.pointerId;
      startXRef.current = event.clientX;
      startYRef.current = event.clientY;
      startTsRef.current = performance.now();
      dragXRef.current = 0;
      axisRef.current = null;
      setDragging(true);
      setDragX(0);
      try {
        el.setPointerCapture(event.pointerId);
      } catch {
        /* ignore */
      }
    };

    const onMove = (event: PointerEvent) => {
      if (activePointerRef.current !== event.pointerId) return;
      if (axisRef.current === "y") return;
      const dx = event.clientX - startXRef.current;
      const dy = event.clientY - startYRef.current;
      if (axisRef.current == null) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        axisRef.current = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
        if (axisRef.current === "y") {
          setDragging(false);
          setDragX(0);
          dragXRef.current = 0;
          return;
        }
      }
      event.preventDefault();
      clearNativeSelection();
      dragXRef.current = dx;
      setDragX(dx);
    };

    const onUp = (event: PointerEvent) => {
      if (activePointerRef.current !== event.pointerId) return;
      try {
        if (el.hasPointerCapture(event.pointerId)) {
          el.releasePointerCapture(event.pointerId);
        }
      } catch {
        /* ignore */
      }
      finish();
    };

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove, { passive: false });
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    return () => {
      el.removeEventListener("selectstart", onSelectStart);
      el.removeEventListener("dragstart", onSelectStart);
      el.removeEventListener("pointerdown", blockMouseSelect);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
    };
  }, [count, goTo]);

  if (count === 0) {
    return (
      <div
        className={cn(
          "flex aspect-square items-center justify-center rounded-xl bg-surface text-muted",
          className,
        )}
      >
        <ImageIcon className="h-12 w-12" strokeWidth={1.25} aria-hidden />
        <span className="sr-only">{emptyLabel}</span>
      </div>
    );
  }

  const slideW = width || 1;
  const offset = -index * slideW + dragX;
  const canSwipe = count > 1;

  return (
    <div className={cn("relative", className)}>
      <div
        ref={viewportRef}
        className={cn(
          "relative aspect-square w-full select-none overflow-hidden rounded-xl bg-surface touch-pan-y",
          "[&_img]:pointer-events-none [&_img]:select-none [&_img]:[-webkit-user-drag:none]",
          canSwipe && (dragging ? "cursor-grabbing" : "cursor-grab"),
        )}
        style={{ WebkitUserSelect: "none", userSelect: "none", WebkitTouchCallout: "none" }}
        role="region"
        aria-roledescription="carousel"
        aria-label={emptyLabel}
        onDragStart={(event) => event.preventDefault()}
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
          {images.map((image, i) => (
            <div
              key={image.id}
              className="relative h-full shrink-0"
              style={{ width: slideW }}
              aria-hidden={i !== index}
            >
              <MediaImg
                url={image.url}
                variants={image.variants}
                preset="pdp"
                quality={80}
                loading={i === index ? "eager" : "lazy"}
                className="pointer-events-none h-full w-full object-cover"
                draggable={false}
              />
            </div>
          ))}
        </div>
      </div>

      {canSwipe ? (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-2.5 z-10 flex items-center justify-center"
          aria-hidden
        >
          <div className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2 py-1.5 backdrop-blur-[2px]">
            {images.map((image, i) => (
              <span
                key={image.id}
                className={cn(
                  "h-1.5 w-1.5 rounded-full shadow-[0_0_0_1px_rgb(0_0_0/0.35)] transition-[background-color,transform,opacity] duration-200",
                  i === index
                    ? "scale-125 bg-white"
                    : "bg-white/55",
                )}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
