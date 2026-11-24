"use client";

import { CaretDown } from "@phosphor-icons/react";
import { useId, type ReactNode } from "react";

import { cn } from "@/market/lib/cn";

export function FilterSection({
  title,
  selected = [],
  open,
  onToggle,
  children,
}: {
  title: string;
  selected?: string[];
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const panelId = useId();
  const many = selected.length > 1;
  const one = selected.length === 1 ? selected[0] : undefined;

  return (
    <section
      className={cn(
        "overflow-hidden border bg-surface transition-[border-radius,border-color] duration-200",
        open ? "rounded-2xl border-gold/30" : "rounded-full border-ink/10",
      )}
    >
      <button
        type="button"
        className="flex w-full items-center gap-3 bg-transparent px-3.5 py-3.5 text-left text-ink"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <span className="font-sans text-[13px] font-semibold tracking-wide text-ink">{title}</span>
          {many ? (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-gold/15 px-1.5 font-sans text-[11px] font-medium text-gold">
              {selected.length}
            </span>
          ) : null}
        </span>
        <span className="inline-flex min-w-0 max-w-[55%] items-center gap-2">
          {one ? (
            <span className="min-w-0 truncate font-sans text-[13px] font-normal tracking-wide text-muted">
              {one}
            </span>
          ) : null}
          <CaretDown
            weight="bold"
            size={14}
            className={cn("shrink-0 text-muted transition-transform duration-300", open && "rotate-180")}
          />
        </span>
      </button>
      <div
        className={cn(
          "grid min-h-0 overflow-hidden transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div id={panelId} className="border-t border-ink/10 px-3.5 py-2">
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}
