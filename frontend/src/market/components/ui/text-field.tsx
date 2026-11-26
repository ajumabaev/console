"use client";

import { Eye, EyeSlash } from "@phosphor-icons/react";
import { useState, type InputHTMLAttributes, type ReactNode } from "react";

import { cn } from "@/market/lib/cn";
import { dictionaries } from "@/market/lib/i18n";
import { useClientLocale } from "@/market/lib/use-client-locale";

export function TextField({
  id,
  label,
  extra,
  className,
  type,
  value,
  invalid,
  variant = "underline",
  onFocus,
  onBlur,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  extra?: ReactNode;
  invalid?: boolean;
  /** 'card' — white rounded input with a static label (market sheets). */
  variant?: "underline" | "card";
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const filled = String(value ?? "").length > 0;
  const floating = focused || filled;
  const isPassword = type === "password";
  const inputType = isPassword ? (visible ? "text" : "password") : type;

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
        <div className="relative">
          <input
            id={id}
            type={inputType}
            value={value}
            className={cn(
              "h-12 w-full rounded-full border-0 bg-[var(--card-bg)] px-5 font-sans text-[13px] font-medium tracking-body outline-none sb-elev-card sm:text-[14px]",
              "focus-visible:ring-2 focus-visible:ring-gold/35",
              isPassword && "pr-12",
              invalid ? "text-[var(--danger)] ring-1 ring-[var(--danger)]" : "text-ink",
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
          />
          {isPassword ? (
            <button
              type="button"
              aria-label={visible ? t.hidePassword : t.showPassword}
              className={cn(
                "absolute right-0 top-0 inline-flex h-12 w-12 items-center justify-center",
                invalid ? "text-[var(--danger)]" : "text-ink",
              )}
              onClick={() => setVisible((current) => !current)}
            >
              {visible ? <EyeSlash weight="thin" size={18} /> : <Eye weight="thin" size={18} />}
            </button>
          ) : null}
        </div>
        {extra ? <div className="mt-3">{extra}</div> : null}
      </div>
    );
  }

  return (
    <div className={cn("niko-field relative pt-6", invalid && "is-invalid", className)}>
      <label
        htmlFor={id}
        className={cn(
          "pointer-events-none absolute left-0 top-[2.55rem] origin-left font-sans font-normal will-change-transform",
          "transition-[transform,color,font-size,letter-spacing] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)]",
          floating
            ? "-translate-y-[2.55rem] text-[11px] uppercase tracking-caps"
            : "translate-y-0 text-[13px] tracking-body",
          invalid ? "text-[var(--danger)]" : floating ? "text-ink" : "text-muted",
        )}
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={inputType}
          value={value}
          className={cn(
            "h-12 w-full border-0 border-b bg-transparent px-0 font-sans text-[13px] font-normal tracking-body outline-none",
            "transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            isPassword && "pr-12",
            invalid
              ? "border-[var(--danger)] text-[var(--danger)] focus:border-[var(--danger)]"
              : "border-ink/25 text-ink focus:border-ink",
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
        />
        {isPassword ? (
          <button
            type="button"
            aria-label={visible ? t.hidePassword : t.showPassword}
            className={cn(
              "absolute right-0 top-0 inline-flex h-12 w-11 items-center justify-end pr-3",
              invalid ? "text-[var(--danger)]" : "text-ink ",
            )}
            onClick={() => setVisible((current) => !current)}
          >
            {visible ? <EyeSlash weight="thin" size={18} /> : <Eye weight="thin" size={18} />}
          </button>
        ) : null}
      </div>
      {extra ? <div className="mt-3">{extra}</div> : null}
    </div>
  );
}
