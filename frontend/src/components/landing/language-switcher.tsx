"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { DashboardActionSheet } from "@/components/dashboard/dashboard-action-sheet";
import { cn } from "@/lib/cn";
import {
  LANGUAGE_ARIA,
  LOCALES,
  LOCALE_NAMES,
  swapLocaleInPath,
} from "@/lib/locale";
import { writeStoredLocale } from "@/lib/locale-preference";
import type { Locale } from "@/types/landing";

/** Matches Tailwind `md` — landing header switches chrome there. */
const MOBILE_QUERY = "(max-width: 767px)";

type LanguageSwitcherProps = {
  locale: Locale;
  className?: string;
};

export function LanguageSwitcher({
  locale,
  className,
}: LanguageSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState<boolean | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const triggerId = useId();
  const names = LOCALE_NAMES[locale];
  const ariaLabel = LANGUAGE_ARIA[locale];
  const mobile = isMobile === true;

  useLayoutEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!open || mobile) return;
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
  }, [open, mobile]);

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

  const optionsList = (
    <ul id={listId} role="listbox" aria-label={ariaLabel} className="py-1">
      {LOCALES.map((code) => {
        const selected = code === locale;
        return (
          <li key={code} role="option" aria-selected={selected}>
            <button
              type="button"
              className={cn(
                "flex w-full items-center gap-2 text-left text-sm font-medium transition-colors",
                mobile
                  ? "min-h-12 rounded-xl px-3.5 py-3"
                  : "px-3.5 py-2.5",
                selected
                  ? mobile
                    ? "bg-inset text-ink"
                    : "bg-surface text-ink"
                  : "text-muted hover:bg-surface hover:text-ink",
              )}
              onClick={() => select(code)}
            >
              <span className="min-w-0 flex-1 truncate">{names[code]}</span>
              {selected ? (
                <Check
                  className="h-4 w-4 shrink-0 text-accent"
                  strokeWidth={2.25}
                />
              ) : (
                <span className="h-4 w-4 shrink-0" aria-hidden />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        id={triggerId}
        type="button"
        className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-surface/80 px-3 text-sm font-semibold tracking-tight text-ink transition-colors hover:bg-surface"
        aria-expanded={open}
        aria-haspopup={mobile ? "dialog" : "listbox"}
        aria-controls={listId}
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

      {mobile ? (
        <DashboardActionSheet
          open={open}
          title={ariaLabel}
          onClose={() => setOpen(false)}
        >
          {optionsList}
        </DashboardActionSheet>
      ) : open ? (
        <div className="absolute right-0 top-full z-50 mt-2 min-w-[10.5rem] overflow-hidden rounded-2xl bg-canvas ring-1 ring-border">
          {optionsList}
        </div>
      ) : null}
    </div>
  );
}
