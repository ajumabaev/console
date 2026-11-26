"use client";

import { cn } from "@/market/lib/cn";
import { colorSwatch } from "@/market/lib/product";

export function ColorSwatches({
  colors,
  value,
  label,
  labels,
  onChange,
}: {
  colors: string[];
  value: string;
  label: string;
  /** Optional display names keyed by color value (hex/rgba). */
  labels?: Record<string, string>;
  onChange: (color: string) => void;
}) {
  if (colors.length === 0) return null;

  const display = (color: string) => labels?.[color] || labels?.[color.toLowerCase()] || color;

  return (
    <fieldset className="min-w-0">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <legend className="font-sans text-[13px] font-medium tracking-body text-muted sm:text-[14px]">
          {label}
        </legend>
        {value ? (
          <span className="font-sans text-[13px] font-medium tracking-body text-ink sm:text-[14px]">{display(value)}</span>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-3">
        {colors.map((color) => {
          const selected = color.toLowerCase() === value.toLowerCase();
          return (
            <button
              key={color}
              type="button"
              aria-label={display(color)}
              aria-pressed={selected}
              title={display(color)}
              className={cn(
                "h-8 w-8 rounded-full border border-ink/15 transition-[box-shadow] duration-300",
                selected && "ring-2 ring-gold ring-offset-2 ring-offset-[var(--card-bg)]",
              )}
              style={{ backgroundColor: colorSwatch(color) }}
              onClick={() => onChange(color)}
            />
          );
        })}
      </div>
    </fieldset>
  );
}
