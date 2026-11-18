"use client";

import { CaretDown } from "@phosphor-icons/react";
import { useState, type ReactNode, type SelectHTMLAttributes } from "react";

import { cn } from "@/market/lib/cn";

export function SelectField({
  id,
  label,
  extra,
  className,
  value,
  invalid,
  disabled,
  children,
  onFocus,
  onBlur,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  extra?: ReactNode;
  invalid?: boolean;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <div className={cn("min-w-0", className)}>
      <label
        htmlFor={id}
        className={cn(
          "mb-1.5 block font-sans text-[12px] font-medium tracking-wide",
          invalid ? "text-[var(--danger)]" : "text-muted",
        )}
      >
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          disabled={disabled}
          className={cn(
            "h-12 w-full appearance-none rounded-control border bg-surface py-0 pl-3.5 pr-10",
            "font-sans text-[13px] font-normal tracking-wide outline-none transition-colors",
            "focus-visible:ring-2 focus-visible:ring-gold/35",
            disabled && "cursor-not-allowed opacity-55",
            invalid
              ? "border-[var(--danger)] text-[var(--danger)]"
              : focused
                ? "border-gold/35 text-ink"
                : "border-ink/10 text-ink",
          )}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          {...props}
          aria-invalid={invalid || undefined}
        >
          {children}
        </select>
        <CaretDown
          weight="bold"
          size={14}
          className={cn(
            "pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2",
            invalid ? "text-[var(--danger)]" : "text-muted",
          )}
          aria-hidden
        />
      </div>
      {extra ? <div className="mt-2">{extra}</div> : null}
    </div>
  );
}
