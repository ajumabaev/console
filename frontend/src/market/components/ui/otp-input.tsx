"use client";

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { cn } from "@/market/lib/cn";

const LENGTH = 6;

function onlyDigits(value: string) {
  return value.replace(/\D/g, "").slice(0, LENGTH);
}

export function OtpInput({
  value,
  onChange,
  disabled,
  autoFocus,
  label,
  invalid,
  error,
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  label: string;
  invalid?: boolean;
  error?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const caretRef = useRef(0);
  const [focused, setFocused] = useState(false);
  const [caret, setCaret] = useState(0);
  const digits = onlyDigits(value);

  const placeCaret = (next: number) => {
    const index = Math.max(0, Math.min(next, digits.length, LENGTH));
    caretRef.current = index;
    setCaret(index);
    const el = inputRef.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(index, index);
  };

  useLayoutEffect(() => {
    if (autoFocus && !disabled) inputRef.current?.focus();
  }, [autoFocus, disabled]);

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el || !focused) return;
    const index = Math.max(0, Math.min(caretRef.current, digits.length, LENGTH));
    caretRef.current = index;
    el.setSelectionRange(index, index);
    setCaret(index);
  }, [digits, focused]);

  const indexFromPoint = (clientX: number, target: HTMLElement) => {
    const row = target.closest("[data-otp-row]") as HTMLElement | null;
    if (!row) return 0;
    const rect = row.getBoundingClientRect();
    const ratio = (clientX - rect.left) / Math.max(rect.width, 1);
    return Math.max(0, Math.min(LENGTH - 1, Math.floor(ratio * LENGTH)));
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.preventDefault();
    const index = indexFromPoint(event.clientX, event.currentTarget);
    placeCaret(Math.min(index, digits.length));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    if (/^\d$/.test(event.key)) {
      event.preventDefault();
      const start = caretRef.current;
      const replace = start < digits.length ? 1 : 0;
      const next = (digits.slice(0, start) + event.key + digits.slice(start + replace)).slice(0, LENGTH);
      caretRef.current = Math.min(start + 1, LENGTH);
      onChange(next);
      return;
    }

    if (event.key === "Backspace") {
      event.preventDefault();
      const start = caretRef.current;
      if (start <= 0) return;
      onChange(digits.slice(0, start - 1) + digits.slice(start));
      caretRef.current = start - 1;
      return;
    }

    if (event.key === "Delete") {
      event.preventDefault();
      const start = caretRef.current;
      if (start >= digits.length) return;
      onChange(digits.slice(0, start) + digits.slice(start + 1));
      return;
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      placeCaret(caretRef.current - 1);
      return;
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      placeCaret(caretRef.current + 1);
      return;
    }

    if (event.key === "Home") {
      event.preventDefault();
      placeCaret(0);
      return;
    }

    if (event.key === "End") {
      event.preventDefault();
      placeCaret(digits.length);
    }
  };

  return (
    <div className="relative">
      <p
        className={cn(
          "mb-4 font-sans text-[10px] font-normal uppercase tracking-[0.24em]",
          invalid ? "text-[var(--danger)]" : "text-ink/45",
        )}
      >
        {label}
      </p>
      <input
        ref={inputRef}
        value={digits}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        pattern="[0-9]*"
        maxLength={LENGTH}
        disabled={disabled}
        aria-label={label}
        aria-invalid={invalid || undefined}
        className="absolute h-px w-px opacity-0"
        onChange={(event) => {
          const next = onlyDigits(event.target.value);
          caretRef.current = next.length;
          onChange(next);
        }}
        onPaste={(event) => {
          const pasted = onlyDigits(event.clipboardData.getData("text"));
          if (!pasted) return;
          event.preventDefault();
          const start = caretRef.current;
          const next = (digits.slice(0, start) + pasted).slice(0, LENGTH);
          caretRef.current = next.length;
          onChange(next);
        }}
        onKeyDown={onKeyDown}
        onFocus={() => {
          setFocused(true);
          placeCaret(Math.min(caretRef.current, digits.length));
        }}
        onBlur={() => setFocused(false)}
      />
      <div
        data-otp-row
        className={cn("niko-otp-row flex gap-2 sm:gap-3", invalid && "is-invalid")}
        onPointerDown={onPointerDown}
      >
        {Array.from({ length: LENGTH }, (_, index) => {
          const char = digits[index] || "";
          const caretHere = focused && caret === index;
          const caretAfter = focused && caret === LENGTH && index === LENGTH - 1;
          const active = caretHere || caretAfter;
          return (
            <div
              key={index}
              className={cn(
                "relative flex h-12 min-w-0 flex-1 items-center justify-center border-b font-sans text-[1.15rem] font-normal tracking-wide",
                invalid ? "border-[var(--danger)] text-[var(--danger)]" : active ? "border-ink text-ink" : "border-ink/25 text-ink",
              )}
            >
              {char}
              {caretHere || caretAfter ? (
                <span
                  className={cn(
                    "niko-otp-caret pointer-events-none absolute top-2 bottom-2 w-[1.5px]",
                    invalid ? "bg-[var(--danger)]" : "bg-ink",
                    caretAfter ? "right-1" : char ? "left-1.5" : "left-1/2 -translate-x-1/2",
                  )}
                />
              ) : null}
            </div>
          );
        })}
      </div>
      {error ? (
        <p className="mt-3 font-sans text-[13px] font-normal tracking-wide text-[var(--danger)]">{error}</p>
      ) : null}
    </div>
  );
}
