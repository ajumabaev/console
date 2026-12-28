"use client";

import {
  createContext,
  useContext,
  type ReactNode,
} from "react";

import { cn } from "@/lib/cn";

/** Replace `{id}` / `{number}` placeholders in card title templates. */
export function formatMobileCardTitle(
  template: string,
  id: string | number,
): string {
  const value = String(id);
  return template
    .replace(/\{id\}/g, value)
    .replace(/\{number\}/g, value);
}

/** `surface` on page canvas; `inset` when nested inside a `bg-surface` box. */
export type MobileTableCardTone = "surface" | "inset";

const MobileTableCardToneContext =
  createContext<MobileTableCardTone>("surface");

type MobileTableCardListProps = {
  children: ReactNode;
  className?: string;
  /** Nested in a surface panel → `inset`. Standalone list → `surface` (default). */
  tone?: MobileTableCardTone;
  /**
   * List sits beside a side box — stay 1-col while cards are shown.
   * Full-width lists (no neighbor) still go 2-col from `sm`.
   */
  beside?: boolean;
};

/** Stack of per-row cards — shown below `lg`, paired with a desktop `<table>`. */
export function MobileTableCardList({
  children,
  className,
  tone = "surface",
  beside = false,
}: MobileTableCardListProps) {
  return (
    <MobileTableCardToneContext.Provider value={tone}>
      <div
        className={cn(
          "grid grid-cols-1 gap-3 lg:hidden",
          !beside && "sm:grid-cols-2",
          className,
        )}
      >
        {children}
      </div>
    </MobileTableCardToneContext.Provider>
  );
}

type MobileTableCardProps = {
  title: string;
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  onMouseEnter?: () => void;
  onFocus?: () => void;
  /** Override list tone for one card. */
  tone?: MobileTableCardTone;
};

/**
 * One table row as a card: header + detail rows.
 * Nested panels must use `tone="inset"` (via list) so cards don't blend into `bg-surface`.
 */
export function MobileTableCard({
  title,
  children,
  className,
  onClick,
  onMouseEnter,
  onFocus,
  tone: toneProp,
}: MobileTableCardProps) {
  const listTone = useContext(MobileTableCardToneContext);
  const tone = toneProp ?? listTone;
  const surfaceClass =
    tone === "inset"
      ? onClick
        ? "bg-inset transition-opacity hover:opacity-90"
        : "bg-inset"
      : onClick
        ? "bg-surface transition-colors hover:bg-inset/50"
        : "bg-surface";

  const body = (
    <>
      <h2 className="mb-4 truncate text-sm font-semibold text-ink">{title}</h2>
      <div className="divide-y divide-border">{children}</div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        onMouseEnter={onMouseEnter}
        onFocus={onFocus}
        className={cn(
          "w-full rounded-2xl p-4 text-left sm:p-5",
          surfaceClass,
          className,
        )}
      >
        {body}
      </button>
    );
  }

  return (
    <section
      className={cn("rounded-2xl p-4 sm:p-5", surfaceClass, className)}
    >
      {body}
    </section>
  );
}

type MobileTableDetailRowProps = {
  label: string;
  value: ReactNode;
  className?: string;
};

/** Label left / value right — same as InfoRow / MetaRow on detail pages. */
export function MobileTableDetailRow({
  label,
  value,
  className,
}: MobileTableDetailRowProps) {
  const empty =
    value == null ||
    value === false ||
    (typeof value === "string" && !value.trim());
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0",
        className,
      )}
    >
      <span className="shrink-0 text-xs font-medium text-muted">{label}</span>
      <div className="min-w-0 max-w-[65%] overflow-hidden text-right text-sm text-ink">
        {empty ? "—" : value}
      </div>
    </div>
  );
}
