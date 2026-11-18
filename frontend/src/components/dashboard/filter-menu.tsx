"use client";

import { Check, ChevronDown } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
} from "react";

import { cn } from "@/lib/cn";
import { useCloseOverlayOnPageScroll } from "@/lib/overlay-scroll";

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
}: FilterMenuProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const triggerId = useId();

  useCloseOverlayOnPageScroll(open, () => onOpenChange(false), rootRef);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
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
  }, [open, onOpenChange]);

  return (
    <div ref={rootRef} className={cn("relative shrink-0", className)}>
      <button
        id={triggerId}
        type="button"
        className={cn(
          "inline-flex h-10 max-w-full items-center gap-1.5 rounded-full bg-surface px-3.5 text-sm font-medium transition-colors",
          open ? "text-ink" : "text-muted hover:text-ink",
        )}
        aria-haspopup="listbox"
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

      {open ? (
        <div
          id={panelId}
          role="listbox"
          aria-labelledby={triggerId}
          data-dashboard-overlay=""
          className={cn(
            "absolute top-[calc(100%+0.5rem)] z-40 min-w-[12.5rem] overflow-hidden rounded-2xl bg-surface py-1.5 shadow-[0_12px_40px_rgb(0_0_0/0.14)] dark:shadow-[0_12px_40px_rgb(0_0_0/0.45)]",
            align === "end" ? "right-0" : "left-0",
          )}
        >
          <ul className="max-h-64 overflow-y-auto overscroll-contain py-0.5">
            {options.map((option) => {
              const selected = option.value === value;
              return (
                <li key={option.value} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    className={cn(
                      "flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-sm transition-colors",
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
                      <Check className="h-4 w-4 shrink-0 text-accent" strokeWidth={2.25} />
                    ) : (
                      <span className="h-4 w-4 shrink-0" aria-hidden />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
