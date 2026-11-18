"use client";

import { Check, Loader2, X } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { getLandingContent } from "@/content/landing";
import { cn } from "@/lib/cn";
import { formatUzs } from "@/lib/format";
import type { MePlan, PlanCode } from "@/types/api";
import type { Locale } from "@/types/landing";

type PlanGateModalProps = {
  plan: MePlan | null;
  open: boolean;
  /** When true, backdrop/Escape/X cannot dismiss (status none|expired). */
  blocking: boolean;
  locale: Locale;
  selecting?: boolean;
  successTitle: string;
  successText: string;
  successContinue: string;
  onSelect: (planCode: PlanCode) => void | Promise<void>;
  onClose: () => void;
};

function landingPlanToCode(id: "start" | "business" | "pro"): PlanCode {
  if (id === "pro") return "individual";
  return id;
}

export function PlanGateModal({
  plan,
  open,
  blocking,
  locale,
  selecting = false,
  successTitle,
  successText,
  successContinue,
  onSelect,
  onClose,
}: PlanGateModalProps) {
  const titleId = useId();
  const pricing = getLandingContent(locale).pricing;
  const [pendingCode, setPendingCode] = useState<PlanCode | null>(null);
  const [phase, setPhase] = useState<"plans" | "success">("plans");

  useEffect(() => {
    if (!open) {
      setPendingCode(null);
      setPhase("plans");
    }
  }, [open]);

  const dismissible = !blocking || phase === "success";
  const busy = selecting || pendingCode !== null;

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && dismissible && !busy) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, dismissible, busy, onClose]);

  if (!open) return null;

  const selectPlan = (code: PlanCode) => {
    if (busy) return;
    setPendingCode(code);
    void Promise.resolve(onSelect(code))
      .then(() => {
        setPhase("success");
      })
      .catch(() => {
        /* parent toasts */
      })
      .finally(() => {
        setPendingCode(null);
      });
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        className="storebox-modal-backdrop-in absolute inset-0 bg-black/55"
        aria-label={dismissible ? "Close" : undefined}
        disabled={!dismissible || busy}
        onClick={() => {
          if (dismissible && !busy) onClose();
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "storebox-modal-panel-in relative z-10 flex flex-col overflow-hidden rounded-t-2xl bg-surface sm:rounded-2xl",
          phase === "success"
            ? "w-fit max-w-[min(100%,24rem)] min-h-[22rem] sm:min-h-[24rem]"
            : "max-h-[min(94dvh,56rem)] w-full max-w-5xl",
        )}
      >
        <div
          className={cn(
            "flex shrink-0 items-start justify-between gap-3 px-5 sm:px-6",
            phase === "success" ? "pt-7 pb-3 sm:pt-8" : "pt-6 pb-4 sm:pt-7 sm:pb-5",
          )}
        >
          <div className="min-w-0">
            <h2
              id={titleId}
              className="font-display text-lg font-semibold tracking-tight text-ink sm:text-xl"
            >
              {phase === "success" ? successTitle : pricing.headline}
            </h2>
            {phase === "success" ? (
              <p className="mt-2 max-w-[18rem] text-sm leading-relaxed text-muted">
                {successText}
              </p>
            ) : null}
          </div>
          {dismissible ? (
            <button
              type="button"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink disabled:opacity-50"
              aria-label="Close"
              disabled={busy}
              onClick={onClose}
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          ) : null}
        </div>

        {phase === "success" ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 pb-8 pt-4 sm:px-8 sm:pb-10 sm:pt-6">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--success)_18%,transparent)] text-success">
              <Check className="h-8 w-8" strokeWidth={2.25} />
            </span>
            <Button
              type="button"
              variant="accent"
              className="h-11 w-full min-w-[12rem] rounded-full text-sm font-semibold"
              onClick={onClose}
            >
              {successContinue}
            </Button>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 sm:px-6 sm:pb-6">
            {/* pt keeps popular badge from clipping under overflow */}
            <div className="grid gap-3 pt-3 sm:gap-4 sm:pt-4 md:grid-cols-3">
              {pricing.plans.map((landingPlan) => {
                const code = landingPlanToCode(landingPlan.id);
                const isFree = landingPlan.priceAmount === "0";
                const priceText = isFree
                  ? pricing.freeLabel
                  : formatUzs(landingPlan.priceAmount);
                const startBlocked =
                  code === "start" && plan != null && !plan.start_eligible;
                const current =
                  plan?.status === "active" && plan.code === code;
                const loading = pendingCode === code;
                const disabled = startBlocked || busy || current;

                return (
                  <button
                    key={landingPlan.id}
                    type="button"
                    disabled={disabled}
                    aria-busy={loading || undefined}
                    onClick={() => {
                      if (disabled) return;
                      selectPlan(code);
                    }}
                    className={cn(
                      "relative flex flex-col rounded-2xl bg-inset p-4 text-left transition-[opacity,transform] duration-200 ease-out sm:p-5",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                      !disabled && "hover:opacity-95 active:scale-[0.995]",
                      landingPlan.popular && "border border-accent",
                      (startBlocked || (busy && !loading)) && "opacity-50",
                      loading && "opacity-60",
                      current && "opacity-70",
                    )}
                  >
                    {landingPlan.popular ? (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-accent px-3 py-1 text-[11px] font-semibold text-on-accent">
                        {pricing.popularLabel}
                      </span>
                    ) : null}

                    <h3 className="font-display text-lg font-semibold tracking-tight text-ink">
                      {landingPlan.name}
                    </h3>

                    <p className="mt-3 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                      <span
                        className={cn(
                          "text-3xl font-bold tabular-nums tracking-tight",
                          landingPlan.popular ? "text-accent" : "text-ink",
                        )}
                      >
                        {priceText}
                      </span>
                      {!isFree ? (
                        <span className="text-sm text-muted">
                          {pricing.currencySuffix}
                        </span>
                      ) : null}
                      <span className="text-sm text-muted">
                        / {landingPlan.period}
                      </span>
                    </p>

                    <ul className="mt-5 flex-1 space-y-2.5">
                      {landingPlan.features.map((feature) => (
                        <li
                          key={feature}
                          className="flex items-start gap-2.5 text-sm text-ink"
                        >
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface text-success">
                            <Check className="h-3 w-3" strokeWidth={2} />
                          </span>
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>

                    <span
                      className={cn(
                        "relative mt-6 inline-flex h-10 w-full items-center justify-center rounded-full text-sm font-semibold",
                        landingPlan.popular
                          ? "bg-accent text-on-accent"
                          : "bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100",
                      )}
                    >
                      <span className={cn(loading && "invisible")}>
                        {current ? landingPlan.name : landingPlan.cta.label}
                      </span>
                      {loading ? (
                        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                          <Loader2
                            className="storebox-spinner h-5 w-5"
                            strokeWidth={2.25}
                          />
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
