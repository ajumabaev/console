"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/cn";
import { useDashboardLayer } from "@/lib/dashboard-layer";
import { useCloseOverlayOnPageScroll } from "@/lib/overlay-scroll";

export type FormSelectOption = {
  value: string;
  label: string;
};

type FormSelectProps = {
  label: string;
  value: string;
  options: FormSelectOption[];
  onChange: (value: string) => void;
  className?: string;
  triggerClassName?: string;
  error?: string;
  /** When false, opening this menu does not close the surrounding modal. */
  manageLayer?: boolean;
  panelZIndex?: number;
};

const defaultTriggerClass =
  "w-full rounded-2xl bg-inset px-3.5 py-2.5 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent/40";

export function FormSelect({
  label,
  value,
  options,
  onChange,
  className,
  triggerClassName,
  error,
  manageLayer = true,
  panelZIndex,
}: FormSelectProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [panelBox, setPanelBox] = useState({ top: 0, left: 0, width: 0 });
  const triggerId = useId();
  const panelId = useId();
  const selected =
    options.find((option) => option.value === value)?.label ?? label;

  useCloseOverlayOnPageScroll(open, () => setOpen(false), rootRef);
  useDashboardLayer(manageLayer && open, () => setOpen(false));

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return;
      setPanelBox({
        top: rect.bottom + 6,
        left: rect.left,
        width: rect.width,
      });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  const panel =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="listbox"
            aria-labelledby={triggerId}
            data-dashboard-overlay=""
            className="fixed z-[80] overflow-hidden rounded-2xl bg-surface py-1.5 shadow-[0_12px_40px_rgb(0_0_0/0.14)] dark:shadow-[0_12px_40px_rgb(0_0_0/0.45)]"
            style={{
              top: panelBox.top,
              left: panelBox.left,
              width: panelBox.width,
              zIndex: panelZIndex,
            }}
          >
            <ul className="max-h-56 overflow-y-auto overscroll-contain">
              {options.map((option) => {
                const isSelected = option.value === value;
                return (
                  <li key={option.value} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      className={cn(
                        "flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-sm transition-colors",
                        isSelected
                          ? "bg-inset font-medium text-ink"
                          : "text-muted hover:bg-inset hover:text-ink",
                      )}
                      onClick={() => {
                        onChange(option.value);
                        setOpen(false);
                      }}
                    >
                      <span className="min-w-0 flex-1 truncate">
                        {option.label}
                      </span>
                      {isSelected ? (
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
          </div>,
          document.body,
        )
      : null;

  return (
    <div ref={rootRef} className={cn("relative space-y-1.5", className)}>
      <span className="text-xs font-medium text-muted">{label}</span>
      <button
        id={triggerId}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          defaultTriggerClass,
          "flex h-11 items-center justify-between gap-2 text-left",
          open ? "ring-2 ring-accent/40" : "",
          triggerClassName,
        )}
      >
        <span className="min-w-0 flex-1 truncate text-ink">{selected}</span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted transition-transform duration-200 ease-out",
            open && "rotate-180",
          )}
          strokeWidth={1.75}
          aria-hidden
        />
      </button>
      {error ? <span className="text-xs text-danger">{error}</span> : null}
      {panel}
    </div>
  );
}
