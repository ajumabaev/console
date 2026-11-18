"use client";

import { CaretDown, CaretUp, Wrench } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import { useDevTools } from "@/market/components/dev/dev-tools-context";
import { cn } from "@/market/lib/cn";

/** Floating Next.js-style toolbar — development only. */
export function DevToolsPanel() {
  const tools = useDevTools();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!tools?.forceSkeleton) return;
    document.documentElement.dataset.devForceSkeleton = "1";
    return () => {
      delete document.documentElement.dataset.devForceSkeleton;
    };
  }, [tools?.forceSkeleton]);

  if (!tools) return null;

  const { forceSkeleton, setForceSkeleton } = tools;

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[99999] flex flex-col items-end gap-2 font-sans">
      {open ? (
        <div
          className="pointer-events-auto w-[16.5rem] border border-ink/15 bg-cream/95 p-3 shadow-[0_12px_40px_rgba(20,16,12,0.18)] backdrop-blur-md"
          role="dialog"
          aria-label="Development tools"
        >
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="font-sans text-[10px] font-normal uppercase tracking-[0.22em] text-ink/50">
              Dev tools
            </p>
            <button
              type="button"
              className="inline-flex h-7 w-7 items-center justify-center text-ink/50 hover:text-ink"
              aria-label="Collapse"
              onClick={() => setOpen(false)}
            >
              <CaretDown weight="bold" size={12} />
            </button>
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-4 py-1.5">
            <span className="min-w-0">
              <span className="block font-sans text-[12px] font-normal tracking-wide text-ink">
                Skeleton loading
              </span>
              <span className="mt-0.5 block font-sans text-[11px] font-normal tracking-wide text-muted">
                Force route skeletons
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={forceSkeleton}
              className={cn(
                "relative h-5 w-9 shrink-0 border transition-colors",
                forceSkeleton ? "border-ink bg-ink" : "border-ink/25 bg-transparent",
              )}
              onClick={() => setForceSkeleton(!forceSkeleton)}
            >
              <span
                className={cn(
                  "absolute top-0.5 h-3.5 w-3.5 bg-cream transition-transform",
                  forceSkeleton ? "left-[18px] bg-cream" : "left-0.5 bg-ink/40",
                )}
              />
            </button>
          </label>
        </div>
      ) : null}

      <button
        type="button"
        className={cn(
          "pointer-events-auto inline-flex h-9 items-center gap-2 border border-ink/15 bg-cream/95 px-3 text-ink shadow-[0_8px_28px_rgba(20,16,12,0.14)] backdrop-blur-md",
          "font-sans text-[10px] font-normal uppercase tracking-[0.2em] hover:border-ink/35",
          forceSkeleton && "border-gold/50 text-ink",
        )}
        aria-expanded={open}
        aria-label="Development tools"
        onClick={() => setOpen((current) => !current)}
      >
        <Wrench weight="bold" size={13} className={forceSkeleton ? "text-gold" : "text-ink/60"} />
        Dev
        {open ? <CaretDown weight="bold" size={10} /> : <CaretUp weight="bold" size={10} />}
        {forceSkeleton ? <span className="h-1.5 w-1.5 bg-gold" aria-hidden /> : null}
      </button>
    </div>
  );
}
