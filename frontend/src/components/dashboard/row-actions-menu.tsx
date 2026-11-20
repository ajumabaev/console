"use client";

import { MoreHorizontal } from "lucide-react";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

import { DashboardActionSheet } from "@/components/dashboard/dashboard-action-sheet";
import { cn } from "@/lib/cn";
import { useDashboardLayer } from "@/lib/dashboard-layer";
import { useCloseOverlayOnPageScroll } from "@/lib/overlay-scroll";
import { useDashboardMobile } from "@/lib/use-dashboard-mobile";

type RowActionsMenuProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label: string;
  /** Mobile ActionSheet header — e.g. "Выберите действие". */
  sheetTitle: string;
  children: ReactNode;
  className?: string;
};

/** Table row "more" menu — dropdown on desktop, action sheet on mobile. */
export function RowActionsMenu({
  open,
  onOpenChange,
  label,
  sheetTitle,
  children,
  className,
}: RowActionsMenuProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const triggerId = useId();
  const mobile = useDashboardMobile();
  const isMobile = mobile === true;
  const [panelBox, setPanelBox] = useState({ top: 0, left: 0, width: 0 });

  useCloseOverlayOnPageScroll(
    open && !isMobile,
    () => onOpenChange(false),
    rootRef,
  );
  useDashboardLayer(open && !isMobile, () => onOpenChange(false));

  useLayoutEffect(() => {
    if (!open || isMobile) return;
    const update = () => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.max(10 * 16, rect.width);
      const left = Math.min(
        Math.max(8, rect.right - width),
        window.innerWidth - width - 8,
      );
      setPanelBox({
        top: rect.bottom + 8,
        left,
        width,
      });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [open, isMobile]);

  useEffect(() => {
    if (!open || isMobile) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (rootRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      // Another menu/filter trigger — exclusive layer closes us after it opens.
      if (target.closest("[aria-haspopup]")) return;
      onOpenChange(false);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onOpenChange(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onOpenChange, isMobile]);

  const desktopPanel =
    open && !isMobile && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="menu"
            aria-labelledby={triggerId}
            data-dashboard-overlay=""
            className="fixed z-[80] min-w-[10rem] overflow-hidden rounded-2xl bg-surface py-1.5 shadow-[0_12px_40px_rgb(0_0_0/0.14)] dark:shadow-[0_12px_40px_rgb(0_0_0/0.45)]"
            style={{
              top: panelBox.top,
              left: panelBox.left,
              width: panelBox.width,
            }}
          >
            {children}
          </div>,
          document.body,
        )
      : null;

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        id={triggerId}
        type="button"
        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
        aria-label={label}
        aria-haspopup={isMobile ? "dialog" : "menu"}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onOpenChange(!open)}
      >
        <MoreHorizontal className="h-4 w-4" strokeWidth={1.75} />
      </button>

      {isMobile ? (
        <DashboardActionSheet
          open={open}
          title={sheetTitle}
          onClose={() => onOpenChange(false)}
        >
          <div
            id={panelId}
            role="menu"
            aria-labelledby={triggerId}
            className="py-1"
          >
            {children}
          </div>
        </DashboardActionSheet>
      ) : (
        desktopPanel
      )}
    </div>
  );
}

export function RowActionsItem({
  children,
  onClick,
  danger = false,
  className,
}: {
  children: ReactNode;
  onClick: () => void;
  danger?: boolean;
  className?: string;
}) {
  const isMobile = useDashboardMobile() === true;
  return (
    <button
      type="button"
      role="menuitem"
      className={cn(
        "flex w-full items-center gap-2 text-left text-sm transition-colors hover:bg-inset",
        isMobile ? "min-h-12 rounded-xl px-3.5 py-3" : "px-3.5 py-2.5",
        danger ? "text-danger" : "text-ink",
        className,
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
