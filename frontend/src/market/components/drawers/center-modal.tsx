"use client";

import { CaretLeft, X } from "@phosphor-icons/react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { DRAWER_LEAVE_MS } from "@/market/components/drawers/side-drawer";
import { dictionaries } from "@/market/lib/i18n";
import { getMarketPortalHost } from "@/market/lib/portal-host";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { cn } from "@/market/lib/cn";

export function CenterModal({
  open,
  title,
  onClose,
  onBack,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  onBack?: () => void;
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
    const timer = window.setTimeout(() => setPresent(false), DRAWER_LEAVE_MS);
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
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-5 sm:p-8" role="presentation">
      <div
        className={cn("niko-drawer-overlay absolute inset-0", shown ? "is-open" : "is-leaving")}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "niko-modal-panel relative flex max-h-[min(82dvh,40rem)] w-full max-w-[32rem] flex-col bg-cream",
          shown ? "is-open" : "is-leaving",
        )}
      >
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-ink/10 px-6 py-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-1">
            {onBack ? (
              <button
                type="button"
                aria-label={t.goBack}
                className="-ml-2 inline-flex h-11 w-11 shrink-0 items-center justify-center text-ink hover:text-gold"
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
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6 sm:px-8 sm:py-8">{children}</div>
      </div>
    </div>,
    host,
  );
}
