"use client";

import { Check, ChevronDown } from "lucide-react";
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

export type FilterMenuOption = {
  value: string;
  label: string;
};

type FilterMenuProps = {
  label: string;
  value: string;
  options: FilterMenuOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (value: string) => void;
  icon?: ReactNode;
  align?: "start" | "end";
  className?: string;
  /** Extra classes for the trigger (e.g. `bg-inset` inside a surface panel). */
  buttonClassName?: string;
  /** Mobile ActionSheet header — e.g. "Выберите период", not the selected value. */
  sheetTitle: string;
};

export function FilterMenu({
  label,
  value,
  options,
  open,
  onOpenChange,
  onChange,
  icon,
  align = "end",
  className,
  buttonClassName,
  sheetTitle,
}: FilterMenuProps) {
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
      const width = Math.max(12.5 * 16, rect.width);
      const left =
        align === "end"
          ? Math.min(
              Math.max(8, rect.right - width),
              window.innerWidth - width - 8,
            )
          : Math.min(rect.left, window.innerWidth - width - 8);
      setPanelBox({
        top: rect.bottom + 8,
        left: Math.max(8, left),
        width,
      });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [open, isMobile, align]);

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

  const optionsList = (
    <ul
      className={cn(
        isMobile
          ? "py-1"
          : "max-h-64 overflow-y-auto overscroll-contain py-0.5",
      )}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <li key={option.value} role="option" aria-selected={selected}>
            <button
              type="button"
              className={cn(
                "flex w-full items-center gap-2 text-left text-sm transition-colors",
                isMobile
                  ? "min-h-12 rounded-xl px-3.5 py-3"
                  : "px-3.5 py-2.5",
                selected
                  ? "bg-inset font-medium text-ink"
                  : "text-muted hover:bg-inset hover:text-ink",
              )}
              onClick={() => {
                onChange(option.value);
                onOpenChange(false);
              }}
            >
              <span className="min-w-0 flex-1 truncate">{option.label}</span>
              {selected ? (
                <Check
                  className="h-4 w-4 shrink-0 text-accent"
                  strokeWidth={2.25}
                />
              ) : (
                <span className="h-4 w-4 shrink-0" aria-hidden />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );

  const desktopPanel =
    open && !isMobile && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="listbox"
            aria-labelledby={triggerId}
            data-dashboard-overlay=""
            className="fixed z-[80] min-w-[12.5rem] overflow-hidden rounded-2xl bg-surface py-1.5 shadow-[0_12px_40px_rgb(0_0_0/0.14)] dark:shadow-[0_12px_40px_rgb(0_0_0/0.45)]"
            style={{
              top: panelBox.top,
              left: panelBox.left,
              width: panelBox.width,
            }}
          >
            {optionsList}
          </div>,
          document.body,
        )
      : null;

  return (
    <div ref={rootRef} className={cn("relative shrink-0", className)}>
      <button
        id={triggerId}
        type="button"
        className={cn(
          "inline-flex h-10 max-w-full items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors",
          buttonClassName ?? "bg-surface",
          open ? "text-ink" : "text-muted hover:text-ink",
        )}
        aria-haspopup={isMobile ? "dialog" : "listbox"}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onOpenChange(!open)}
      >
        {icon}
        <span className="truncate">{label}</span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 transition-transform duration-200",
            open && "rotate-180",
          )}
          strokeWidth={1.75}
          aria-hidden
        />
      </button>

      {isMobile ? (
        <DashboardActionSheet
          open={open}
          title={sheetTitle}
          onClose={() => onOpenChange(false)}
        >
          <div id={panelId} role="listbox" aria-labelledby={triggerId}>
            {optionsList}
          </div>
        </DashboardActionSheet>
      ) : (
        desktopPanel
      )}
    </div>
  );
}
