"use client";

import { Minus, Plus, Trash } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import { cn } from "@/market/lib/cn";

export function QuantityStepper({
  value,
  min = 0,
  max,
  disabled,
  size = "sm",
  trashAtOne = true,
  className,
  onChange,
}: {
  value: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  size?: "sm" | "md";
  /** When true (default), show trash icon at qty 1. Cart uses false — delete is separate. */
  trashAtOne?: boolean;
  className?: string;
  onChange: (next: number) => void;
}) {
  // Local mirror so rapid taps don't wait on parent re-render / network.
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    setDisplay(value);
  }, [value]);

  const commit = (next: number) => {
    const capped =
      max !== undefined ? Math.min(Math.max(next, min), max) : Math.max(next, min);
    setDisplay(capped);
    onChange(capped);
  };

  if (size === "md") {
    return (
      <MdQuantityStepper
        value={display}
        min={min}
        max={max}
        disabled={disabled}
        trashAtOne={trashAtOne}
        className={className}
        onChange={commit}
      />
    );
  }

  const showTrash = trashAtOne && display <= 1;

  return (
    <div
      className={cn(
        "inline-flex h-9 items-center overflow-hidden rounded-control border border-ink/10 bg-surface",
        disabled && "pointer-events-none opacity-40",
        className,
      )}
    >
      <button
        type="button"
        aria-label={showTrash ? "Remove" : "Decrease"}
        className={cn(
          "inline-flex h-full w-8 items-center justify-center transition-colors",
          showTrash ? "text-[var(--danger)] hover:bg-[color-mix(in_srgb,var(--danger)_10%,transparent)]" : "text-ink hover:bg-stone/80",
        )}
        disabled={disabled || display <= min}
        onClick={() => commit(display - 1)}
      >
        {showTrash ? <Trash weight="bold" size={14} /> : <Minus weight="bold" size={14} />}
      </button>
      <span className="min-w-7 text-center font-sans text-[13px] font-semibold tabular-nums tracking-wide text-ink">
        {display}
      </span>
      <button
        type="button"
        aria-label="Increase"
        className="inline-flex h-full w-8 items-center justify-center text-ink transition-colors hover:bg-stone/80"
        disabled={disabled || (max !== undefined && display >= max)}
        onClick={() => commit(display + 1)}
      >
        <Plus weight="bold" size={14} />
      </button>
    </div>
  );
}

function MdQuantityStepper({
  value,
  min = 0,
  max,
  disabled,
  trashAtOne = true,
  className,
  onChange,
}: {
  value: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  trashAtOne?: boolean;
  className?: string;
  onChange: (next: number) => void;
}) {
  const decreaseBlocked = disabled || value <= min;
  const increaseBlocked = disabled || (max !== undefined && value >= max);
  const showTrash = trashAtOne && value <= 1;

  return (
    <div
      className={cn(
        "grid h-12 w-full grid-cols-3 items-center overflow-hidden rounded-control border border-ink/10 bg-surface",
        disabled && "pointer-events-none",
        className,
      )}
    >
      <button
        type="button"
        aria-label={showTrash ? "Remove" : "Decrease"}
        aria-disabled={decreaseBlocked}
        className={cn(
          "inline-flex h-full w-full items-center justify-center transition-colors",
          showTrash ? "text-[var(--danger)] hover:bg-[color-mix(in_srgb,var(--danger)_10%,transparent)]" : "text-ink hover:bg-stone/60",
          decreaseBlocked && "pointer-events-none opacity-30",
        )}
        onClick={() => {
          if (decreaseBlocked) return;
          onChange(value - 1);
        }}
      >
        <span className="relative inline-flex size-4 items-center justify-center">
          <Minus
            weight="bold"
            size={16}
            className={cn("absolute inset-0 m-auto", showTrash && "invisible")}
          />
          <Trash
            weight="bold"
            size={16}
            className={cn("absolute inset-0 m-auto", !showTrash && "invisible")}
          />
        </span>
      </button>
      <span className="flex min-w-[2ch] items-center justify-center border-x border-ink/10 text-center font-sans text-[13px] font-semibold tabular-nums tracking-wide text-ink">
        {value}
      </span>
      <button
        type="button"
        aria-label="Increase"
        aria-disabled={increaseBlocked}
        className={cn(
          "inline-flex h-full w-full items-center justify-center text-ink transition-colors hover:bg-stone/60",
          increaseBlocked && "pointer-events-none opacity-30",
        )}
        onClick={() => {
          if (increaseBlocked) return;
          onChange(value + 1);
        }}
      >
        <Plus weight="bold" size={16} />
      </button>
    </div>
  );
}
