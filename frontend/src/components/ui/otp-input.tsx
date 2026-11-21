"use client";

import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

import { cn } from "@/lib/cn";

const LENGTH = 6;

function onlyDigits(value: string) {
  return value.replace(/\D/g, "").slice(0, LENGTH);
}

type OtpInputProps = {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  label: string;
  invalid?: boolean;
  error?: string;
};

/** Split 6-digit display that behaves as a single input (NikoVella pattern). */
export function OtpInput({
  value,
  onChange,
  disabled,
  autoFocus,
  label,
  invalid,
  error,
}: OtpInputProps) {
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
    const cells = Array.from(row.querySelectorAll("[data-otp-cell]"));
    for (let i = 0; i < cells.length; i += 1) {
      const rect = cells[i]?.getBoundingClientRect();
      if (rect && clientX <= rect.right) return i;
    }
    return LENGTH - 1;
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
      const next = (
        digits.slice(0, start) +
        event.key +
        digits.slice(start + replace)
      ).slice(0, LENGTH);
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
          "mb-3 text-sm font-medium",
          invalid ? "text-danger" : "text-ink",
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
        className={cn(
          "storebox-otp-row flex items-center gap-2 sm:gap-3",
          invalid && "is-invalid",
        )}
        onPointerDown={onPointerDown}
      >
        {Array.from({ length: LENGTH }, (_, index) => {
          const char = digits[index] || "";
          const caretHere = focused && caret === index;
          const caretAfter = focused && caret === LENGTH && index === LENGTH - 1;
          return (
            <div key={index} className="contents">
              {index === 3 ? (
                <span
                  className="pointer-events-none mx-0.5 h-px w-3 shrink-0 bg-muted sm:w-4"
                  aria-hidden
                />
              ) : null}
              <div
                data-otp-cell
                className={cn(
                  "relative flex h-12 min-w-0 flex-1 items-center justify-center rounded-2xl bg-surface text-lg font-semibold tracking-wide",
                  invalid ? "text-danger" : "text-ink",
                )}
              >
                {char}
                {caretHere || caretAfter ? (
                  <span
                    className={cn(
                      "storebox-otp-caret pointer-events-none absolute top-2.5 bottom-2.5 w-[1.5px]",
                      invalid ? "bg-danger" : "bg-ink",
                      // Filled cell → caret after the digit (right); empty → centered.
                      caretAfter || char
                        ? "right-2"
                        : "left-1/2 -translate-x-1/2",
                    )}
                  />
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
      {error ? (
        <p className="mt-3 px-1 text-xs font-medium text-danger">{error}</p>
      ) : null}
    </div>
  );
}
