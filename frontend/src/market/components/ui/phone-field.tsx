"use client";

import { useLayoutEffect, useRef, type InputHTMLAttributes } from "react";

import { cn } from "@/market/lib/cn";
import { formatUzLocal, formatUzPhone } from "@/market/lib/phone-uz";

export function PhoneField({
  id,
  label,
  className,
  value,
  invalid,
  variant = "underline",
  onChange,
  onFocus,
  onBlur,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "type"> & {
  label: string;
  value: string;
  invalid?: boolean;
  variant?: "underline" | "card";
  onChange: (value: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const caretDigitsRef = useRef<number | null>(null);
  const local = formatUzLocal(value);

  useLayoutEffect(() => {
    const input = inputRef.current;
    const target = caretDigitsRef.current;
    if (!input || target == null) return;
    let pos = 0;
    let seen = 0;
    while (pos < local.length && seen < target) {
      if (/\d/.test(local[pos] || "")) seen += 1;
      pos += 1;
    }
    input.setSelectionRange(pos, pos);
    caretDigitsRef.current = null;
  }, [local]);

  if (variant === "card") {
    return (
      <div className={cn("niko-field relative", invalid && "is-invalid", className)}>
        <label
          htmlFor={id}
          className={cn(
            "mb-2 block px-1 font-sans text-[13px] font-medium tracking-body sm:text-[14px]",
            invalid ? "text-[var(--danger)]" : "text-muted",
          )}
        >
          {label}
        </label>
        <div
          className={cn(
            "flex h-12 cursor-text items-center rounded-full bg-[var(--card-bg)] px-5 sb-elev-card",
            "focus-within:ring-2 focus-within:ring-gold/35",
            invalid && "ring-1 ring-[var(--danger)]",
          )}
          onClick={() => inputRef.current?.focus()}
        >
          <span
            className={cn(
              "shrink-0 select-none pr-2 font-sans text-[13px] font-medium tracking-body sm:text-[14px]",
              invalid ? "text-[var(--danger)]" : "text-ink",
            )}
            aria-hidden
          >
            +998
          </span>
          <input
            {...props}
            ref={inputRef}
            id={id}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            value={local}
            aria-invalid={invalid || undefined}
            className={cn(
              "h-12 min-w-0 flex-1 border-0 bg-transparent px-0 font-sans text-[13px] font-medium tracking-body outline-none sm:text-[14px]",
              invalid ? "text-[var(--danger)]" : "text-ink",
            )}
            onChange={(event) => {
              const caret = event.target.selectionStart ?? event.target.value.length;
              caretDigitsRef.current = event.target.value.slice(0, caret).replace(/\D/g, "").length;
              onChange(formatUzPhone(event.target.value));
            }}
            onFocus={onFocus}
            onBlur={onBlur}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={cn("niko-field relative pt-6", invalid && "is-invalid", className)}>
      <label
        htmlFor={id}
        className={cn(
          "pointer-events-none absolute left-0 top-0 origin-left font-sans text-[11px] font-normal uppercase tracking-caps",
          invalid ? "text-[var(--danger)]" : "text-ink",
        )}
      >
        {label}
      </label>
      <div
        className={cn(
          "flex h-12 cursor-text items-center border-0 border-b bg-transparent",
          "transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          invalid ? "border-[var(--danger)]" : "border-ink/25 focus-within:border-ink",
        )}
        onClick={() => inputRef.current?.focus()}
      >
        <span
          className={cn(
            "shrink-0 select-none pr-2 font-sans text-[13px] font-normal tracking-body",
            invalid ? "text-[var(--danger)]" : "text-ink",
          )}
          aria-hidden
        >
          +998
        </span>
        <input
          {...props}
          ref={inputRef}
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          value={local}
          aria-invalid={invalid || undefined}
          className={cn(
            "h-12 min-w-0 flex-1 border-0 bg-transparent px-0 font-sans text-[13px] font-normal tracking-body outline-none",
            invalid ? "text-[var(--danger)]" : "text-ink",
          )}
          onChange={(event) => {
            const caret = event.target.selectionStart ?? event.target.value.length;
            caretDigitsRef.current = event.target.value.slice(0, caret).replace(/\D/g, "").length;
            onChange(formatUzPhone(event.target.value));
          }}
          onFocus={onFocus}
          onBlur={onBlur}
        />
      </div>
    </div>
  );
}
