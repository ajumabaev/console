"use client";

import { Check, Loader2, X } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { PaymentMethodRow } from "@/components/dashboard/payment-method-row";
import { Button } from "@/components/ui/button";
import { getLandingContent } from "@/content/landing";
import { cn } from "@/lib/cn";
import { useDashboardLayer } from "@/lib/dashboard-layer";
import { formatUzs } from "@/lib/format";
import { SUPPORT_TELEGRAM_URL } from "@/lib/support-contact";
import type { MePlan, PlanCode } from "@/types/api";
import type { Locale } from "@/types/landing";

type PaymentMethodId = "click" | "payme";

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
  paymentTitle?: string;
  paymentContinue?: string;
  paymentClick?: string;
  paymentPayme?: string;
  onSelect: (
    planCode: PlanCode,
    opts?: { method?: PaymentMethodId },
  ) => void | Promise<{ pay_url?: string | null; invoice_id?: number | null } | void>;
  /** Poll until invoice is paid (Business + InPay). */
  onWaitPaid?: (invoiceId: number) => Promise<void>;
  onClose: () => void;
};

const PAYMENT_METHODS: Array<{
  id: PaymentMethodId;
  labelKey: "paymentClick" | "paymentPayme";
  iconSrc: string;
}> = [
  {
    id: "click",
    labelKey: "paymentClick",
    iconSrc: "/images/payments/click.svg",
  },
  {
    id: "payme",
    labelKey: "paymentPayme",
    iconSrc: "/images/payments/payme.svg",
  },
];

function landingPlanToCode(id: "start" | "business" | "pro"): PlanCode {
  if (id === "pro") return "individual";
  return id;
}

function requiresPayment(code: PlanCode): boolean {
  return code === "business";
}

function isContactOnly(code: PlanCode): boolean {
  return code === "individual";
}

function openSupportTelegram() {
  window.open(SUPPORT_TELEGRAM_URL, "_blank", "noopener,noreferrer");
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
  paymentTitle = "Payment method",
  paymentContinue = "Continue",
  paymentClick = "Click",
  paymentPayme = "Payme",
  onSelect,
  onWaitPaid,
  onClose,
}: PlanGateModalProps) {
  const titleId = useId();
  const pricing = getLandingContent(locale).pricing;
  const [pendingCode, setPendingCode] = useState<PlanCode | null>(null);
  const [payCode, setPayCode] = useState<PlanCode | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>("click");
  const [phase, setPhase] = useState<"plans" | "payment" | "success">("plans");

  useDashboardLayer(open, onClose, { sticky: blocking });

  useEffect(() => {
    if (!open) {
      setPendingCode(null);
      setPayCode(null);
      setPaymentMethod("click");
      setPhase("plans");
    }
  }, [open]);

  const dismissible = !blocking || phase === "success" || phase === "payment";
  const busy = selecting || pendingCode !== null;

  const goBackFromPayment = () => {
    setPhase("plans");
    setPayCode(null);
  };

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || busy) return;
      if (phase === "payment") {
        goBackFromPayment();
        return;
      }
      if (dismissible) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, dismissible, busy, onClose, phase]);

  if (!open) return null;

  const paymentLabels = {
    paymentClick: paymentClick,
    paymentPayme: paymentPayme,
  } as const;

  const selectPlan = (code: PlanCode, method?: PaymentMethodId) => {
    if (busy || isContactOnly(code)) return;
    setPendingCode(code);
    void Promise.resolve(onSelect(code, method ? { method } : undefined))
      .then(async (result) => {
        const payUrl = result && typeof result === "object" ? result.pay_url : null;
        const invoiceId =
          result && typeof result === "object" ? result.invoice_id : null;
        if (payUrl) {
          window.open(payUrl, "_blank", "noopener,noreferrer");
        }
        if (invoiceId && onWaitPaid) {
          await onWaitPaid(invoiceId);
        }
        setPhase("success");
      })
      .catch(() => {
        /* parent toasts */
      })
      .finally(() => {
        setPendingCode(null);
      });
  };

  const onPlanClick = (code: PlanCode) => {
    if (busy) return;
    if (isContactOnly(code)) {
      openSupportTelegram();
      return;
    }
    if (requiresPayment(code)) {
      setPayCode(code);
      setPaymentMethod("click");
      setPhase("payment");
      return;
    }
    selectPlan(code);
  };

  const onPaymentContinue = () => {
    if (!payCode || busy) return;
    selectPlan(payCode, paymentMethod);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        className="storebox-modal-backdrop-in absolute inset-0 bg-black/55"
        aria-label={dismissible ? "Close" : undefined}
        disabled={!dismissible || busy}
        onClick={() => {
          if (busy) return;
          // Payment: backdrop closes the whole modal; X goes back to plans.
          if (phase === "payment") {
            onClose();
            return;
          }
          if (dismissible) onClose();
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "storebox-modal-panel-in relative z-10 flex flex-col overflow-hidden rounded-t-2xl bg-surface sm:rounded-2xl",
          phase === "success"
            ? "h-[min(94dvh,28rem)] w-full max-w-[min(100%,24rem)] sm:h-[28rem]"
            : phase === "payment"
              ? "w-full max-w-md"
              : "max-h-[min(94dvh,56rem)] w-full max-w-5xl",
        )}
      >
        <div
          className={cn(
            "flex shrink-0 items-start justify-between gap-3 px-5 sm:px-6",
            phase === "success"
              ? "pt-5 pb-2 sm:pt-6"
              : "pt-6 pb-4 sm:pt-7 sm:pb-5",
          )}
        >
          <div className="min-w-0">
            {phase === "success" ? (
              <span id={titleId} className="sr-only">
                {successTitle}
              </span>
            ) : (
              <h2
                id={titleId}
                className="font-display text-lg font-semibold tracking-tight text-ink sm:text-xl"
              >
                {phase === "payment" ? paymentTitle : pricing.headline}
              </h2>
            )}
          </div>
          {dismissible ? (
            <button
              type="button"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink disabled:opacity-50"
              aria-label={phase === "payment" ? "Back" : "Close"}
              disabled={busy}
              onClick={() => {
                if (busy) return;
                if (phase === "payment") {
                  goBackFromPayment();
                  return;
                }
                onClose();
              }}
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          ) : (
            <span className="h-10 w-10 shrink-0" aria-hidden />
          )}
        </div>

        {phase === "success" ? (
          <div className="flex min-h-0 flex-1 flex-col px-6 pb-6 sm:px-8 sm:pb-8">
            <div className="flex min-h-0 flex-1 items-center justify-center">
              <div className="flex flex-col items-center text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--success)_18%,transparent)] text-success">
                  <Check className="h-8 w-8" strokeWidth={2.25} />
                </span>
                <p className="mt-6 font-display text-lg font-semibold tracking-tight text-ink sm:text-xl">
                  {successTitle}
                </p>
                <p className="mt-2 max-w-[18rem] text-sm leading-relaxed text-muted">
                  {successText}
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="accent"
              className="mt-6 h-11 w-full rounded-full text-sm font-semibold"
              onClick={onClose}
            >
              {successContinue}
            </Button>
          </div>
        ) : phase === "payment" ? (
          <div className="flex min-h-0 flex-1 flex-col px-5 pb-5 sm:px-6 sm:pb-6">
            <div className="space-y-2.5">
              {PAYMENT_METHODS.map((method) => (
                <PaymentMethodRow
                  key={method.id}
                  name="plan-payment-method"
                  value={method.id}
                  label={paymentLabels[method.labelKey]}
                  iconSrc={method.iconSrc}
                  checked={paymentMethod === method.id}
                  onChange={(value) =>
                    setPaymentMethod(value as PaymentMethodId)
                  }
                />
              ))}
            </div>
            <Button
              type="button"
              variant="accent"
              className="mt-6 h-11 w-full rounded-full text-sm font-semibold"
              disabled={busy || !payCode}
              loading={busy}
              onClick={onPaymentContinue}
            >
              {paymentContinue}
            </Button>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 sm:px-6 sm:pb-6">
            <div className="grid gap-3 pt-3 sm:gap-4 sm:pt-4 md:grid-cols-3">
              {pricing.plans.map((landingPlan) => {
                const code = landingPlanToCode(landingPlan.id);
                const contactOnly = isContactOnly(code);
                const isFree = landingPlan.priceAmount === "0";
                const priceText = isFree
                  ? pricing.freeLabel
                  : formatUzs(landingPlan.priceAmount);
                const startBlocked =
                  code === "start" && plan != null && !plan.start_eligible;
                const current =
                  !contactOnly &&
                  plan?.status === "active" &&
                  plan.code === code;
                const loading = pendingCode === code;
                const disabled =
                  contactOnly ? busy : startBlocked || busy || current;

                return (
                  <button
                    key={landingPlan.id}
                    type="button"
                    disabled={disabled}
                    aria-busy={loading || undefined}
                    onClick={() => {
                      if (contactOnly) {
                        if (!busy) openSupportTelegram();
                        return;
                      }
                      if (disabled) return;
                      onPlanClick(code);
                    }}
                    className={cn(
                      "relative flex flex-col rounded-2xl bg-inset p-4 text-left transition-[opacity,transform] duration-200 ease-out sm:p-5",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                      !disabled && "hover:opacity-95 active:scale-[0.995]",
                      landingPlan.popular && "border border-accent",
                      (startBlocked || (busy && !loading && !contactOnly)) &&
                        "opacity-35",
                      loading && "opacity-45",
                      current && "opacity-40",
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
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success">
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
                          : "bg-surface text-ink",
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
