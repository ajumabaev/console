"use client";

import { CaretDown } from "@phosphor-icons/react";
import { useId, type ReactNode } from "react";

import { cn } from "@/market/lib/cn";

export function ProductAccordion({
  title,
  open,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const panelId = useId();

  return (
    <div
      className={cn(
        "overflow-hidden rounded-control border bg-surface transition-colors",
        open ? "border-gold/30" : "border-ink/10",
      )}
    >
      <button
        type="button"
        className="flex w-full items-center gap-3 bg-transparent px-3.5 py-3.5 text-left text-ink"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span className="min-w-0 flex-1 font-sans text-[13px] font-semibold tracking-wide text-ink">
          {title}
        </span>
        <CaretDown
          weight="bold"
          size={14}
          className={cn("shrink-0 text-muted transition-transform duration-300", open && "rotate-180")}
        />
      </button>
      <div
        className={cn(
          "grid min-h-0 overflow-hidden transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div
            id={panelId}
            className="border-t border-ink/10 px-3.5 py-3.5 font-sans text-[13px] font-normal leading-relaxed text-muted"
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
