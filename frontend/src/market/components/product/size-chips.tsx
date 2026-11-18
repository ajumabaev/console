"use client";

import { cn } from "@/market/lib/cn";

export function SizeChips({
  sizes,
  value,
  label,
  invalid,
  onChange,
}: {
  sizes: string[];
  value: string;
  label: string;
  invalid?: boolean;
  onChange: (size: string) => void;
}) {
  if (sizes.length === 0) return null;

  return (
    <fieldset className="min-w-0">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <legend className="font-sans text-[11px] font-normal uppercase tracking-[0.2em] text-muted">
          {label}
        </legend>
        {value ? (
          <span className="font-sans text-[13px] font-normal tracking-wide text-ink">{value}</span>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-3">
        {sizes.map((size) => {
          const selected = size === value;
          return (
            <button
              key={size}
              type="button"
              aria-pressed={selected}
              className={cn(
                "min-w-8 rounded-full border px-3 py-1 font-sans text-[12px] font-normal tracking-wide transition-[box-shadow,border-color] duration-300",
                invalid ? "border-ink/40" : "border-ink/20",
                selected && "ring-1 ring-ink ring-offset-2 ring-offset-cream",
              )}
              onClick={() => onChange(size)}
            >
              {size}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
