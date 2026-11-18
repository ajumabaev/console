import type { InputHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/cn";

const inputClass =
  "min-h-11 w-full rounded-full border border-transparent bg-surface px-4 text-sm text-ink outline-none transition-[box-shadow,border-color] focus-visible:ring-2 focus-visible:ring-accent/40";

type FieldProps = {
  label: ReactNode;
  error?: string;
  errorId?: string;
} & InputHTMLAttributes<HTMLInputElement>;

export function Field({
  label,
  error,
  errorId,
  className,
  id,
  name: _ignoredName,
  ...inputProps
}: FieldProps) {
  const describedBy = error ? errorId : undefined;

  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={cn(
          inputClass,
          error ? "border-danger focus-visible:ring-danger/30" : "",
          className,
        )}
        {...inputProps}
      />
      {error ? (
        <p id={errorId} className="px-1 text-xs font-medium text-danger">
          {error}
        </p>
      ) : null}
    </label>
  );
}
