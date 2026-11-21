"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type InputHTMLAttributes, type ReactNode } from "react";

import { cn } from "@/lib/cn";

const inputClass =
  "min-h-11 w-full rounded-full border border-transparent py-2.5 pl-4 pr-12 text-sm text-ink outline-none transition-[box-shadow,border-color] focus-visible:ring-2 focus-visible:ring-accent/40";

type PasswordFieldProps = {
  label: string;
  /** Trailing control beside the label (e.g. Get → @BotFather). */
  labelAction?: ReactNode;
  error?: string;
  errorId?: string;
  showLabel: string;
  hideLabel: string;
  /** Input surface. Use `canvas` on gray/surface panels so the field stays visible. */
  tone?: "surface" | "canvas";
} & Omit<InputHTMLAttributes<HTMLInputElement>, "type">;

export function PasswordField({
  label,
  labelAction,
  error,
  errorId,
  showLabel,
  hideLabel,
  tone = "surface",
  className,
  id,
  name: _ignoredName,
  ...inputProps
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const describedBy = error ? errorId : undefined;

  return (
    <div className="block space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
        {labelAction ? <div className="shrink-0">{labelAction}</div> : null}
      </div>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn(
            inputClass,
            tone === "canvas" ? "bg-inset" : "bg-surface",
            error ? "border-danger focus-visible:ring-danger/30" : "",
            className,
          )}
          {...inputProps}
        />
        <button
          type="button"
          className="absolute inset-y-0 right-1.5 inline-flex min-h-10 min-w-10 items-center justify-center rounded-full text-muted transition-colors hover:text-ink"
          aria-label={visible ? hideLabel : showLabel}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? (
            <EyeOff className="h-4 w-4" strokeWidth={2} />
          ) : (
            <Eye className="h-4 w-4" strokeWidth={2} />
          )}
        </button>
      </div>
      {error ? (
        <p id={errorId} className="px-1 text-xs font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
