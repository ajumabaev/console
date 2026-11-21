"use client";

import { CaretLeft, X } from "@phosphor-icons/react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { dictionaries } from "@/market/lib/i18n";
import { getMarketPortalHost } from "@/market/lib/portal-host";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { cn } from "@/market/lib/cn";

const LEAVE_MS = 180;

export { LEAVE_MS as DRAWER_LEAVE_MS };

export function SideDrawer({
  open,
  title,
  onClose,
  onBack,
  footer,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  onBack?: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const titleId = useId();
  const [mounted, setMounted] = useState(false);
  const [present, setPresent] = useState(open);
  const [shown, setShown] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (open) {
      setPresent(true);
      setShown(false);
      let inner = 0;
      const outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => setShown(true));
      });
      return () => {
        cancelAnimationFrame(outer);
        cancelAnimationFrame(inner);
      };
    }
    setShown(false);
    const timer = window.setTimeout(() => setPresent(false), LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!present) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [present, onClose]);

  const host = getMarketPortalHost();
  if (!mounted || !present || !host) return null;

  return createPortal(
    <div className="fixed inset-0 z-[80]" role="presentation">
      <div
        className={cn("niko-drawer-overlay absolute inset-0", shown ? "is-open" : "is-leaving")}
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "niko-drawer-panel absolute inset-y-0 right-0 flex h-full w-full max-w-[38rem] flex-col bg-cream lg:max-w-[42rem]",
          shown ? "is-open" : "is-leaving",
        )}
      >
        <header className="flex h-[var(--header-h)] shrink-0 items-center justify-between gap-4 px-8 pt-[env(safe-area-inset-top,0px)] md:px-12 lg:px-16">
          <div className="flex min-w-0 items-center gap-1">
            {onBack ? (
              <button
                type="button"
                aria-label={t.goBack}
                className="-ml-3 inline-flex h-11 w-11 shrink-0 items-center justify-center text-ink hover:text-gold"
                onClick={onBack}
              >
                <CaretLeft weight="thin" size={22} />
              </button>
            ) : null}
            <h2
              id={titleId}
              className="min-w-0 truncate font-display text-[1.25rem] font-normal tracking-[0.04em] text-ink md:text-[1.4rem]"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            aria-label={t.closeDrawer}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-ink hover:text-gold"
            onClick={onClose}
          >
            <X weight="thin" size={22} />
          </button>
        </header>
        <div
          className={cn(
            "min-h-0 flex-1 overflow-y-auto px-8 pt-6 md:px-12 md:pt-8 lg:px-16 lg:pt-10",
            footer
              ? "pb-8 md:pb-10"
              : "pb-[max(3rem,env(safe-area-inset-bottom,0px))] md:pb-16 lg:pb-20",
          )}
        >
          {children}
        </div>
        {footer ? (
          <div className="shrink-0 border-t border-ink/10 px-8 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] pt-6 md:px-12 md:pb-8 md:pt-7 lg:px-16">
            {footer}
          </div>
        ) : null}
      </aside>
    </div>,
    host,
  );
}
