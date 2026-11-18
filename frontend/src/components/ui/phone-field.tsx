"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import {
  UZ_PHONE_PREFIX,
  extractUzLocalDigits,
  formatUzLocalPhone,
} from "@/lib/phone";

type PhoneFieldProps = {
  label: ReactNode;
  value: string;
  onChange: (localDigits: string) => void;
  error?: string;
  errorId?: string;
  id?: string;
  disabled?: boolean;
  autoComplete?: string;
};

export function PhoneField({
  label,
  value,
  onChange,
  error,
  errorId,
  id,
  disabled,
  autoComplete = "tel-national",
}: PhoneFieldProps) {
  const localDigits = extractUzLocalDigits(value);
  const display = formatUzLocalPhone(localDigits);
  const describedBy = error ? errorId : undefined;

  return (
    <div className="block space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <div className="flex gap-2">
        <div
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-surface px-4 text-sm font-semibold tabular-nums text-ink"
          aria-hidden
        >
          {UZ_PHONE_PREFIX}
        </div>
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete={autoComplete}
          disabled={disabled}
          value={display}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn(
            "min-h-11 w-full min-w-0 rounded-full border border-transparent bg-surface px-4 text-sm tabular-nums tracking-wide text-ink outline-none transition-[box-shadow,border-color] focus-visible:ring-2 focus-visible:ring-accent/40",
            error ? "border-danger focus-visible:ring-danger/30" : "",
          )}
          onChange={(event) => onChange(extractUzLocalDigits(event.target.value))}
        />
      </div>
      {error ? (
        <p id={errorId} className="px-1 text-xs font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
