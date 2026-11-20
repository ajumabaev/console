"use client";

import { ChevronLeft, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type TouchEvent,
} from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/cn";
import { useDashboardLayer } from "@/lib/dashboard-layer";

/** Match nikovella ActionSheet leave timing. */
const SHEET_LEAVE_MS = 180;
const SWIPE_CLOSE_PX = 96;
const SWIPE_CLOSE_VELOCITY = 0.55;

type DashboardActionSheetProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  onBack?: () => void;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Accessible label for the close control. */
  closeLabel?: string;
  backLabel?: string;
};

/**
 * Mobile bottom action sheet for dashboard menus (filters, more, profile).
 * Open/close motion matches nikovella ActionSheet (spring up, snappy leave + drag).
 */
export function DashboardActionSheet({
  open,
  title,
  onClose,
  onBack,
  children,
  className,
  bodyClassName,
  closeLabel = "Close",
  backLabel = "Back",
}: DashboardActionSheetProps) {
  const titleId = useId();
  const [mounted, setMounted] = useState(false);
  const [present, setPresent] = useState(false);
  const [shown, setShown] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dragY, setDragY] = useState(0);
  const startYRef = useRef(0);
  const startTsRef = useRef(0);
  const dragYRef = useRef(0);

  useEffect(() => setMounted(true), []);
  useDashboardLayer(open, onClose);

  useEffect(() => {
    if (open) {
      setPresent(true);
      setShown(false);
      setDragging(false);
      setDragY(0);
      dragYRef.current = 0;
      // Double rAF: paint closed frame first so the CSS transition can run.
      let raf2 = 0;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => setShown(true));
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        if (raf2) window.cancelAnimationFrame(raf2);
      };
    }
    setShown(false);
    setDragging(false);
    setDragY((y) =>
      y > 0
        ? Math.max(y, typeof window !== "undefined" ? window.innerHeight : 600)
        : 0,
    );
    const timer = window.setTimeout(() => {
      setPresent(false);
      setDragY(0);
      dragYRef.current = 0;
    }, SHEET_LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!present) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (onBack) onBack();
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [present, onClose, onBack]);

  const onHandleTouchStart = useCallback(
    (event: TouchEvent) => {
      if (!shown) return;
      const y = event.touches[0]?.clientY ?? 0;
      startYRef.current = y;
      startTsRef.current = performance.now();
      dragYRef.current = 0;
      setDragging(true);
      setDragY(0);
    },
    [shown],
  );

  const onHandleTouchMove = useCallback(
    (event: TouchEvent) => {
      if (!dragging) return;
      const y = event.touches[0]?.clientY ?? 0;
      const dy = Math.max(0, y - startYRef.current);
      dragYRef.current = dy;
      setDragY(dy);
    },
    [dragging],
  );

  const onHandleTouchEnd = useCallback(() => {
    if (!dragging) return;
    const dy = dragYRef.current;
    const elapsed = Math.max(16, performance.now() - startTsRef.current);
    const velocity = dy / elapsed;
    setDragging(false);
    if (dy >= SWIPE_CLOSE_PX || velocity >= SWIPE_CLOSE_VELOCITY) {
      onClose();
      return;
    }
    setDragY(0);
    dragYRef.current = 0;
  }, [dragging, onClose]);

  if (!mounted || !present) return null;

  const panelStyle: CSSProperties = {
    ["--sheet-drag" as string]: `${dragY}px`,
  };

  return createPortal(
    <div className="fixed inset-0 z-[70]" role="presentation">
      <div
        className={cn(
          "storebox-sheet-overlay absolute inset-0",
          shown ? "is-open" : "is-leaving",
        )}
        style={
          shown && dragY > 0
            ? { opacity: Math.max(0.12, 1 - dragY / 280) }
            : undefined
        }
        aria-hidden
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-dashboard-overlay=""
        style={panelStyle}
        className={cn(
          "storebox-action-sheet absolute inset-x-0 bottom-0 mx-auto flex w-full max-w-lg flex-col overflow-hidden bg-surface text-ink",
          shown ? "is-open" : "is-leaving",
          dragging && "is-dragging",
          className,
        )}
      >
        <div
          className="flex shrink-0 touch-none flex-col items-center px-2 pb-1 pt-2"
          onTouchStart={onHandleTouchStart}
          onTouchMove={onHandleTouchMove}
          onTouchEnd={onHandleTouchEnd}
          onTouchCancel={onHandleTouchEnd}
        >
          <span
            className="h-1 w-10 rounded-full bg-border"
            aria-hidden
          />
        </div>
        <div
          className="flex shrink-0 touch-none items-center gap-1 border-b border-border px-2 py-2"
          onTouchStart={onHandleTouchStart}
          onTouchMove={onHandleTouchMove}
          onTouchEnd={onHandleTouchEnd}
          onTouchCancel={onHandleTouchEnd}
        >
          {onBack ? (
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
              aria-label={backLabel}
              onClick={onBack}
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
            </button>
          ) : (
            <span className="w-10" aria-hidden />
          )}
          <h2
            id={titleId}
            className="min-w-0 flex-1 truncate text-center text-sm font-semibold text-ink"
          >
            {title}
          </h2>
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
            aria-label={closeLabel}
            onClick={onClose}
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
        <div
          className={cn(
            "min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1",
            bodyClassName,
          )}
        >
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
