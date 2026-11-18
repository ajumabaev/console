"use client";

import { CaretDown, Check } from "@phosphor-icons/react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import { ActionSheet } from "@/market/components/drawers/action-sheet";
import { useDrawer } from "@/market/components/drawers/drawer-provider";
import { cn } from "@/market/lib/cn";

const MENU_ENTER_MS = 90;
const MENU_LEAVE_MS = 140;
const MOBILE_MQ = "(max-width: 767px)";

function useIsMobile() {
  // Always start false so SSR HTML matches the first client render.
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MQ);
    const sync = () => setMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  return mobile;
}

function SizeOptionList({
  id,
  sizes,
  value,
  onPick,
  padded = false,
}: {
  id?: string;
  sizes: string[];
  value: string;
  onPick: (size: string) => void;
  padded?: boolean;
}) {
  return (
    <ul
      id={id}
      role="listbox"
      className={cn(padded ? "-mx-4 py-1" : "max-h-64 overflow-y-auto py-1.5")}
    >
      {sizes.map((size) => {
        const selected = size === value;
        return (
          <li key={size} role="option" aria-selected={selected}>
            <button
              type="button"
              className={cn(
                "flex w-full items-center justify-between gap-4 text-left font-sans text-[13px] font-normal tracking-wide transition-colors",
                padded ? "px-4 py-4" : "px-3.5 py-3",
                "hover:bg-stone hover:text-ink focus-visible:bg-stone focus-visible:text-ink focus-visible:outline-none",
                selected ? "bg-gold/10 text-ink" : "bg-transparent text-muted",
              )}
              onClick={() => onPick(size)}
            >
              <span>{size}</span>
              {selected ? <Check weight="bold" size={14} className="shrink-0 text-gold" aria-hidden /> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function SizeSelect({
  sizes,
  value,
  label,
  sheetTitle,
  invalid,
  onChange,
}: {
  sizes: string[];
  value: string;
  label: string;
  /** ActionSheet heading; falls back to `label` when omitted. */
  sheetTitle?: string;
  invalid?: boolean;
  onChange: (size: string) => void;
}) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const leaveTimerRef = useRef(0);
  const mobile = useIsMobile();
  const { active, openOverlay, closeDrawer } = useDrawer();

  const [mounted, setMounted] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [sheetWanted, setSheetWanted] = useState(false);

  const sheetOpen = sheetWanted && active === "size";
  const dropdownExpanded = !mobile && mounted && !leaving;

  const reducedMotion = () =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const closeDropdown = useCallback(() => {
    if (!mounted || leaving) return;
    window.clearTimeout(leaveTimerRef.current);
    if (reducedMotion()) {
      setMounted(false);
      setPanelOpen(false);
      setReady(false);
      setLeaving(false);
      return;
    }
    setReady(false);
    setLeaving(true);
    setPanelOpen(false);
    leaveTimerRef.current = window.setTimeout(() => {
      setMounted(false);
      setLeaving(false);
    }, MENU_LEAVE_MS);
  }, [leaving, mounted]);

  const openDropdown = useCallback(() => {
    window.clearTimeout(leaveTimerRef.current);
    setLeaving(false);
    setMounted(true);
  }, []);

  const closeSheet = useCallback(() => {
    setSheetWanted(false);
    if (active === "size") closeDrawer();
  }, [active, closeDrawer]);

  const openSheet = useCallback(() => {
    setSheetWanted(true);
    openOverlay("size");
  }, [openOverlay]);

  // Another overlay took the stack — drop local sheet claim.
  useEffect(() => {
    if (active !== "size") setSheetWanted(false);
  }, [active]);

  // Desktop ↔ mobile resize: don't leave both open.
  useEffect(() => {
    if (mobile) {
      window.clearTimeout(leaveTimerRef.current);
      setMounted(false);
      setPanelOpen(false);
      setReady(false);
      setLeaving(false);
      return;
    }
    setSheetWanted(false);
  }, [mobile]);

  useEffect(() => {
    if (!mobile && active === "size") closeDrawer();
  }, [active, closeDrawer, mobile]);

  useEffect(() => {
    if (!mounted || leaving || mobile) return;
    if (reducedMotion()) {
      setPanelOpen(true);
      setReady(true);
      return;
    }
    setPanelOpen(false);
    setReady(false);
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setPanelOpen(true));
    });
    const readyTimer = window.setTimeout(() => setReady(true), MENU_ENTER_MS);
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
      window.clearTimeout(readyTimer);
    };
  }, [leaving, mobile, mounted]);

  useEffect(() => {
    if (!mounted || mobile) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) closeDropdown();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeDropdown();
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [closeDropdown, mobile, mounted]);

  useEffect(() => () => window.clearTimeout(leaveTimerRef.current), []);

  const pick = (size: string) => {
    onChange(size);
    if (mobile) closeSheet();
    else closeDropdown();
  };

  if (sizes.length === 0) return null;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        className={cn(
          "flex w-full items-center gap-3 rounded-control border bg-surface px-3.5 py-3.5 text-left transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/35",
          invalid
            ? "border-[var(--danger)]"
            : dropdownExpanded || sheetOpen
              ? "border-gold/30"
              : "border-ink/10 hover:border-ink/20",
        )}
        aria-haspopup={mobile ? "dialog" : "listbox"}
        aria-expanded={mobile ? sheetOpen : dropdownExpanded}
        aria-controls={mobile ? undefined : listId}
        aria-label={value ? `${label} ${value}` : label}
        onClick={() => {
          if (mobile) {
            if (sheetOpen) closeSheet();
            else openSheet();
            return;
          }
          if (dropdownExpanded) closeDropdown();
          else openDropdown();
        }}
      >
        <span
          className={cn(
            "min-w-0 flex-1 font-sans text-[13px] font-semibold tracking-wide",
            invalid ? "text-[var(--danger)]" : "text-ink",
          )}
        >
          {label}
        </span>
        <span className="inline-flex min-w-0 max-w-[55%] items-center gap-2">
          {value ? (
            <span
              className={cn(
                "min-w-0 truncate font-sans text-[13px] font-normal tracking-wide",
                invalid ? "text-[var(--danger)]" : "text-muted",
              )}
            >
              {value}
            </span>
          ) : null}
          <CaretDown
            weight="bold"
            size={14}
            className={cn(
              "shrink-0 transition-[transform,color] duration-300",
              invalid ? "text-[var(--danger)]" : "text-muted",
              (dropdownExpanded || sheetOpen) && "rotate-180",
            )}
          />
        </span>
      </button>

      {!mobile && mounted ? (
        <div className="absolute inset-x-0 top-[calc(100%+0.35rem)] z-20">
          <div
            className={cn(
              "overflow-hidden rounded-control border border-ink/10 bg-surface shadow-soft",
              "origin-top transition-[opacity,transform] duration-150 ease-out",
              panelOpen && ready ? "scale-100 opacity-100" : "scale-[0.98] opacity-0",
              leaving && "pointer-events-none opacity-0",
            )}
          >
            <SizeOptionList id={listId} sizes={sizes} value={value} onPick={pick} />
          </div>
        </div>
      ) : null}

      {mobile ? (
        <ActionSheet
          open={sheetOpen}
          title={sheetTitle ?? label}
          onClose={closeSheet}
          height="min(52dvh, var(--app-height, 100dvh))"
          maxHeight="min(60dvh, var(--app-height, 100dvh))"
          fill
        >
          <SizeOptionList sizes={sizes} value={value} onPick={pick} padded />
        </ActionSheet>
      ) : null}
    </div>
  );
}
