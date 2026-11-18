"use client";

import { Check } from "lucide-react";

import { cn } from "@/lib/cn";

type CheckboxProps = {
  checked: boolean;
  onChange: () => void;
  "aria-label": string;
  className?: string;
};

/** Round StoreBox checkbox — bordered ring, accent fill when on, padded hit area. */
export function Checkbox({
  checked,
  onChange,
  "aria-label": ariaLabel,
  className,
}: CheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onChange}
      className={cn(
        "-m-2 inline-flex shrink-0 items-center justify-center p-2",
        className,
      )}
    >
      <span
        className={cn(
          "inline-flex h-5 w-5 items-center justify-center rounded-full border transition-colors duration-200",
          checked
            ? "border-accent bg-accent text-on-accent"
            : "border-border bg-inset text-transparent hover:border-[color-mix(in_srgb,var(--accent)_45%,var(--border))] hover:bg-[color-mix(in_srgb,var(--accent)_12%,var(--canvas))]",
        )}
        aria-hidden
      >
        <Check
          className={cn("h-3 w-3", checked ? "opacity-100" : "opacity-0")}
          strokeWidth={2.5}
        />
      </span>
    </button>
  );
}
