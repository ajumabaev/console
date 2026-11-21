"use client";

import { CaretLeft, X } from "@phosphor-icons/react";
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

import { DRAWER_LEAVE_MS } from "@/market/components/drawers/side-drawer";
import { dictionaries } from "@/market/lib/i18n";
import { getMarketPortalHost } from "@/market/lib/portal-host";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { cn } from "@/market/lib/cn";

const SWIPE_CLOSE_PX = 96;
/** px per ms — a short flick down dismisses. */
const SWIPE_CLOSE_VELOCITY = 0.55;

/** Default cap when a sheet does not pass its own maxHeight. */
const DEFAULT_MAX_HEIGHT = "min(85dvh, var(--app-height, 100dvh))";

type ActionSheetProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  onBack?: () => void;
  children: ReactNode;
  /** Sticky footer below the scroll body (e.g. Reset / Apply). */
  footer?: ReactNode;
  /**
   * Panel max-height. Prefer % / dvh of the stable viewport so the sheet never
   * fully covers the device. Each caller should pass its own when it differs
   * from the default.
   */
  maxHeight?: string;
  /**
   * Stretch the panel to `height` (or `maxHeight`) even when content is short,
   * so the scroll viewport stays stable.
   */
  fill?: boolean;
  /** Explicit fixed height when `fill` is true, or when a sheet wants a locked size. */
  height?: string;
  className?: string;
  bodyClassName?: string;
  footerClassName?: string;
};

/**
 * Bottom action sheet — CSS open/close, handle+header drag that
 * follows the finger. Body scroll is separate so mobile doesn't fight drag.
 */
export function ActionSheet({
  open,
  title,
  onClose,
  onBack,
  children,
  footer,
  maxHeight = DEFAULT_MAX_HEIGHT,
  fill = false,
  height,
  className,
  bodyClassName,
  footerClassName,
}: ActionSheetProps) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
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

  useEffect(() => {
    if (open) {
      setPresent(true);
      setShown(false);
      setDragging(false);
      setDragY(0);
      dragYRef.current = 0;
      // Double rAF: paint closed frame first so CSS transition can run on Mini App WebKit.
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
    // Continue a swipe-dismiss from the dragged offset so it doesn't snap back up.
    setDragY((y) =>
      y > 0 ? Math.max(y, typeof window !== "undefined" ? window.innerHeight : 600) : 0,
    );
    const timer = window.setTimeout(() => {
      setPresent(false);
      setDragY(0);
      dragYRef.current = 0;
    }, DRAWER_LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!present) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [present, onClose]);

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

  const host = getMarketPortalHost();
  if (!mounted || !present || !host) return null;

  const panelStyle: CSSProperties = {
    // Drive drag via CSS var so reduced-motion rules can't zero out transform.
    ["--sheet-drag" as string]: `${dragY}px`,
  };
  if (maxHeight) panelStyle.maxHeight = maxHeight;
  if (fill) panelStyle.height = height || maxHeight;
  else if (height) panelStyle.height = height;

  return createPortal(
    <div className="fixed inset-0 z-[80]" role="presentation">
      <div
        className={cn("niko-drawer-overlay absolute inset-0", shown ? "is-open" : "is-leaving")}
        style={shown && dragY > 0 ? { opacity: Math.max(0.12, 1 - dragY / 280) } : undefined}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={panelStyle}
        className={cn(
          "niko-action-sheet absolute inset-x-0 bottom-0 mx-auto flex w-full max-w-[26.25rem] flex-col overflow-hidden bg-cream",
          shown ? "is-open" : "is-leaving",
          dragging && "is-dragging",
          className,
        )}
      >
        <div
          className="flex shrink-0 touch-none flex-col items-center px-4 pb-1 pt-2.5"
          onTouchStart={onHandleTouchStart}
          onTouchMove={onHandleTouchMove}
          onTouchEnd={onHandleTouchEnd}
          onTouchCancel={onHandleTouchEnd}
        >
          <span className="h-1 w-10 rounded-full bg-ink/20" aria-hidden />
        </div>
        <header
          className="relative flex shrink-0 touch-none items-center justify-center border-b border-ink/10 px-12 pb-3 pt-2"
          onTouchStart={onHandleTouchStart}
          onTouchMove={onHandleTouchMove}
          onTouchEnd={onHandleTouchEnd}
          onTouchCancel={onHandleTouchEnd}
        >
          {onBack ? (
            <button
              type="button"
              aria-label={t.goBack}
              className="absolute left-2 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 shrink-0 items-center justify-center text-ink"
              onClick={onBack}
            >
              <CaretLeft weight="bold" size={18} />
            </button>
          ) : null}
          <h2
            id={titleId}
            className="min-w-0 truncate text-center font-display text-[1.05rem] font-extrabold tracking-tight text-ink"
          >
            {title}
          </h2>
          <button
            type="button"
            aria-label={t.closeDrawer}
            className="absolute right-2 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 shrink-0 items-center justify-center text-ink"
            onClick={onClose}
          >
            <X weight="bold" size={18} />
          </button>
        </header>
        <div
          className={cn(
            "min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] px-4 pt-4",
            footer
              ? "pb-4"
              : "pb-[max(1.25rem,env(safe-area-inset-bottom,0px))]",
            bodyClassName,
          )}
        >
          {children}
        </div>
        {footer ? (
          <div
            className={cn(
              "shrink-0 border-t border-ink/10 bg-cream px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]",
              footerClassName,
            )}
          >
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    host,
  );
}
