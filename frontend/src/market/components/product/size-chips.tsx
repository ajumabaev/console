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
        <legend className="font-sans text-[13px] font-medium tracking-body text-muted sm:text-[14px]">
          {label}
        </legend>
        {value ? (
          <span className="font-sans text-[13px] font-medium tracking-body text-ink sm:text-[14px]">{value}</span>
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
                "h-10 min-w-10 rounded-full px-4 font-sans text-[13px] font-medium tracking-cta transition-colors sm:text-[14px]",
                selected ? "bg-gold text-[var(--on-gold)] sb-elev-chip-active" : "bg-cream text-muted",
                invalid && !selected && "ring-1 ring-[var(--danger)]",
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
