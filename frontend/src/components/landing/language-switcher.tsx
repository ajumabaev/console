"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/cn";
import {
  LANGUAGE_ARIA,
  LOCALES,
  LOCALE_NAMES,
  swapLocaleInPath,
} from "@/lib/locale";
import { writeStoredLocale } from "@/lib/locale-preference";
import type { Locale } from "@/types/landing";

type LanguageSwitcherProps = {
  locale: Locale;
  className?: string;
};

export function LanguageSwitcher({
  locale,
  className,
}: LanguageSwitcherProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const names = LOCALE_NAMES[locale];
  const ariaLabel = LANGUAGE_ARIA[locale];

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onScroll = () => setOpen(false);

    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
    };
  }, [open]);

  const select = (next: Locale) => {
    if (next === locale) {
      setOpen(false);
      return;
    }
    writeStoredLocale(next);
    const nextPath =
      swapLocaleInPath(window.location.pathname, next) +
      window.location.search +
      window.location.hash;
    window.location.assign(nextPath);
  };

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        type="button"
        className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-surface/80 px-3 text-sm font-semibold tracking-tight text-ink transition-colors hover:bg-surface"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{names[locale]}</span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted transition-transform duration-200 ease-out",
            open && "rotate-180",
          )}
          strokeWidth={2.25}
          aria-hidden
        />
      </button>

      {open ? (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className="absolute right-0 top-full z-50 mt-2 min-w-[10.5rem] overflow-hidden rounded-2xl bg-canvas py-1 ring-1 ring-border"
        >
          {LOCALES.map((code) => (
            <li key={code} role="option" aria-selected={code === locale}>
              <button
                type="button"
                className={cn(
                  "flex w-full items-center px-3.5 py-2.5 text-left text-sm font-medium transition-colors",
                  code === locale
                    ? "bg-surface text-ink"
                    : "text-muted hover:bg-surface hover:text-ink",
                )}
                onClick={() => select(code)}
              >
                {names[code]}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
