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
        <legend className="font-sans text-[11px] font-normal uppercase tracking-[0.2em] text-muted">
          {label}
        </legend>
        {value ? (
          <span className="font-sans text-[13px] font-normal tracking-wide text-ink">{display(value)}</span>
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
                "h-6 w-6 rounded-full border border-ink/20 transition-[box-shadow] duration-300",
                selected && "ring-1 ring-ink ring-offset-2 ring-offset-cream",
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
