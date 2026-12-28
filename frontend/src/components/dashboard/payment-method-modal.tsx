"use client";

import { X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { showToast } from "@/components/toast/toast-provider";
import { revealPaymentMethod } from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import { useDashboardLayer } from "@/lib/dashboard-layer";
import type { PaymentMethodPublic } from "@/types/api";

export type PaymentMethodFieldsCopy = {
  title: string;
  tabCard: string;
  tabProvider: string;
  cardNumber: string;
  holderFirstName: string;
  holderLastName: string;
  networkLabel: string;
  save: string;
  cancel: string;
  /** Toast when required fields fail client validation. */
  fillData: string;
  validation: {
    cardNumberRequired: string;
    cardNumberInvalid: string;
    holderFirstRequired: string;
    holderLastRequired: string;
  };
};

export type PaymentMethodPayload = {
  card_number: string;
  holder_first_name: string;
  holder_last_name: string;
};

type PaymentTab = "card" | "provider";

const cardInputClass =
  "min-h-10 rounded-full border-0 bg-white/10 px-4 py-2 font-medium text-white outline-none placeholder:text-white/45 focus-visible:ring-2 focus-visible:ring-white/35";

const nameInputClass = cn(cardInputClass, "w-full text-sm");

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

/** Uzcard / HUMO PAN length. */
export const CARD_NUMBER_DIGITS = 16;

/** Formatted placeholder / width sample: `0000 0000 0000 0000`. */
const CARD_NUMBER_SAMPLE = "0000 0000 0000 0000";

export function formatCardGroups(digits: string): string {
  const cleaned = digitsOnly(digits).slice(0, CARD_NUMBER_DIGITS);
  return cleaned.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
}

/** HUMO/Uzcard PAN: exactly 16 digits. */
export function isValidCardNumber(value: string): boolean {
  return digitsOnly(value).length === CARD_NUMBER_DIGITS;
}

/** Person name: letters (any script), spaces, hyphen, apostrophe; 2–64 chars. */
export function isValidHolderName(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 2 || trimmed.length > 64) return false;
  if (!/^[\p{L}][\p{L}\s'.-]*$/u.test(trimmed)) return false;
  const letters = trimmed.replace(/[^\p{L}]/gu, "");
  return letters.length >= 2;
}

export function sanitizeHolderName(value: string): string {
  return value.replace(/[^\p{L}\s'.-]/gu, "").slice(0, 64);
}

export function validatePaymentMethodFields(
  payload: PaymentMethodPayload,
): Record<string, string> {
  const next: Record<string, string> = {};
  if (!isValidCardNumber(payload.card_number)) {
    next.card_number = "invalid";
  }
  if (!isValidHolderName(payload.holder_first_name)) {
    next.holder_first_name = "invalid";
  }
  if (!isValidHolderName(payload.holder_last_name)) {
    next.holder_last_name = "invalid";
  }
  return next;
}

export function PaymentMethodBody({
  copy,
  cardNumber,
  firstName,
  lastName,
  errors,
  disabled = false,
  onCardNumber,
  onFirstName,
  onLastName,
  onClearError,
  hideTabs = false,
}: {
  copy: PaymentMethodFieldsCopy;
  cardNumber: string;
  firstName: string;
  lastName: string;
  errors: Record<string, string>;
  disabled?: boolean;
  onCardNumber: (value: string) => void;
  onFirstName: (value: string) => void;
  onLastName: (value: string) => void;
  onClearError: (key: string) => void;
  hideTabs?: boolean;
}) {
  const [tab, setTab] = useState<PaymentTab>("card");
  const formattedCard = formatCardGroups(cardNumber);
  const cardWidthChars = CARD_NUMBER_SAMPLE.length;
  const showCard = hideTabs || tab === "card";

  return (
    <div className="space-y-4">
      {hideTabs ? null : (
        <div
          role="tablist"
          aria-label={copy.title}
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "card"}
            className={cn(
              "inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-medium transition-colors",
              tab === "card"
                ? "bg-accent text-on-accent"
                : "bg-surface text-muted hover:text-ink",
            )}
            onClick={() => setTab("card")}
          >
            {copy.tabCard}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={false}
            disabled
            className="inline-flex min-h-10 cursor-not-allowed items-center rounded-full bg-inset px-3.5 text-sm font-medium text-muted opacity-45"
          >
            {copy.tabProvider}
          </button>
        </div>
      )}

      {showCard ? (
        <div className="space-y-3">
          <div
            className="flex aspect-[1.9/1] w-full flex-col overflow-hidden rounded-2xl"
            style={{
              background:
                "linear-gradient(145deg, #1d4ed8 0%, #1e3a8a 55%, #0f172a 100%)",
            }}
          >
            <div className="flex min-h-0 flex-1 flex-col justify-between gap-3 p-4 sm:p-5">
              <div className="flex items-start justify-end">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/85">
                  {copy.networkLabel}
                </span>
              </div>

              <label className="block max-w-full">
                <span className="sr-only">{copy.cardNumber}</span>
                <input
                  inputMode="numeric"
                  autoComplete="cc-number"
                  disabled={disabled}
                  placeholder={CARD_NUMBER_SAMPLE}
                  value={formattedCard}
                  maxLength={CARD_NUMBER_SAMPLE.length}
                  onChange={(e) => {
                    onCardNumber(
                      digitsOnly(e.target.value).slice(0, CARD_NUMBER_DIGITS),
                    );
                    onClearError("card_number");
                  }}
                  aria-invalid={Boolean(errors.card_number)}
                  style={{
                    width: `min(100%, calc(${cardWidthChars}ch + ${cardWidthChars * 0.12}em + 2rem))`,
                  }}
                  className={cn(
                    cardInputClass,
                    "max-w-full font-mono text-xl tracking-[0.12em] tabular-nums sm:text-2xl",
                    errors.card_number && "ring-2 ring-danger",
                  )}
                />
              </label>
            </div>

            <div className="shrink-0 bg-[#0b1b33]/70 px-4 py-3 sm:px-5 sm:py-3.5">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block min-w-0">
                  <span className="sr-only">{copy.holderFirstName}</span>
                  <input
                    autoComplete="cc-given-name"
                    disabled={disabled}
                    maxLength={64}
                    value={firstName}
                    placeholder={copy.holderFirstName}
                    onChange={(e) => {
                      onFirstName(sanitizeHolderName(e.target.value));
                      onClearError("holder_first_name");
                    }}
                    aria-invalid={Boolean(errors.holder_first_name)}
                    className={cn(
                      nameInputClass,
                      errors.holder_first_name && "ring-2 ring-danger",
                    )}
                  />
                </label>
                <label className="block min-w-0">
                  <span className="sr-only">{copy.holderLastName}</span>
                  <input
                    autoComplete="cc-family-name"
                    disabled={disabled}
                    maxLength={64}
                    value={lastName}
                    placeholder={copy.holderLastName}
                    onChange={(e) => {
                      onLastName(sanitizeHolderName(e.target.value));
                      onClearError("holder_last_name");
                    }}
                    aria-invalid={Boolean(errors.holder_last_name)}
                    className={cn(
                      nameInputClass,
                      errors.holder_last_name && "ring-2 ring-danger",
                    )}
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

type PaymentMethodModalProps = {
  open: boolean;
  mode: "gate" | "settings";
  copy: PaymentMethodFieldsCopy;
  initial: PaymentMethodPublic | null;
  submitting?: boolean;
  onSave: (payload: PaymentMethodPayload) => void | Promise<void>;
  onClose: () => void;
  /** Render the form as a page card instead of a dialog. */
  embedded?: boolean;
  /** Hide the card's own save button. Parent saves through `submitSignal`. */
  hideSave?: boolean;
  submitSignal?: number;
  onState?: (state: { dirty: boolean; busy: boolean }) => void;
  /** Full PAN already loaded by the ops panel. Skips the store reveal call. */
  knownCard?: string | null;
};

export function PaymentMethodModal({
  open,
  mode,
  copy,
  initial,
  submitting = false,
  onSave,
  onClose,
  embedded = false,
  hideSave = false,
  submitSignal = 0,
  onState,
  knownCard,
}: PaymentMethodModalProps) {
  const titleId = useId();
  const shown = embedded || open;
  const [cardNumber, setCardNumber] = useState("");
  const [cardBaseline, setCardBaseline] = useState("");
  const [cardLoading, setCardLoading] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useDashboardLayer(shown && !embedded, onClose);

  const baseline = useMemo(
    () => ({
      firstName: initial?.holder_first_name ?? "",
      lastName: initial?.holder_last_name ?? "",
      last4: initial?.last4 ?? "",
    }),
    [initial],
  );

  useEffect(() => {
    if (!shown) return;
    let cancelled = false;

    setFirstName(baseline.firstName);
    setLastName(baseline.lastName);
    setErrors({});

    const loadCard = async () => {
      if (mode === "settings" && knownCard != null) {
        const digits = digitsOnly(knownCard);
        setCardNumber(digits);
        setCardBaseline(digits);
        setCardLoading(false);
        return;
      }
      if (mode === "settings" && baseline.last4) {
        setCardLoading(true);
        try {
          const { card_number } = await revealPaymentMethod();
          if (cancelled) return;
          const digits = digitsOnly(card_number);
          setCardNumber(digits);
          setCardBaseline(digits);
        } catch {
          if (cancelled) return;
          setCardNumber("");
          setCardBaseline("");
        } finally {
          if (!cancelled) setCardLoading(false);
        }
        return;
      }
      setCardNumber("");
      setCardBaseline("");
      setCardLoading(false);
    };

    void loadCard();
    return () => {
      cancelled = true;
    };
  }, [shown, mode, baseline.firstName, baseline.lastName, baseline.last4, knownCard]);

  useEffect(() => {
    if (!shown || embedded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [shown, embedded, submitting, onClose]);

  const dirty =
    mode === "gate"
      ? true
      : digitsOnly(cardNumber) !== cardBaseline ||
        firstName !== baseline.firstName ||
        lastName !== baseline.lastName;
  const busy = submitting || cardLoading;
  const onStateRef = useRef(onState);
  onStateRef.current = onState;
  const seenSignal = useRef(submitSignal);

  const clearError = (key: string) => {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSubmit = () => {
    if (mode === "settings" && !dirty) return;
    const payload: PaymentMethodPayload = {
      card_number: digitsOnly(cardNumber),
      holder_first_name: firstName.trim(),
      holder_last_name: lastName.trim(),
    };
    const nextErrors = validatePaymentMethodFields(payload);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      showToast(copy.fillData, "error");
      return;
    }
    void Promise.resolve(onSave(payload)).catch(() => {
      /* parent toasts */
    });
  };

  useEffect(() => {
    onStateRef.current?.({ dirty, busy });
  }, [dirty, busy]);

  useEffect(() => {
    if (!hideSave || submitSignal === seenSignal.current) return;
    seenSignal.current = submitSignal;
    handleSubmit();
  }, [hideSave, submitSignal, handleSubmit]);

  if (!shown) return null;

  const fields = (
    <PaymentMethodBody
      copy={copy}
      cardNumber={cardNumber}
      firstName={firstName}
      lastName={lastName}
      errors={errors}
      disabled={submitting || cardLoading}
      onCardNumber={setCardNumber}
      onFirstName={setFirstName}
      onLastName={setLastName}
      onClearError={clearError}
      hideTabs={embedded}
    />
  );
  const saveButton = (
    <Button
      type="button"
      variant="accent"
      className={cn(
        "h-11 rounded-full text-sm font-semibold",
        embedded ? "w-full sm:w-fit" : mode === "gate" ? "w-full" : "sm:min-w-[7rem]",
      )}
      loading={submitting}
      disabled={submitting || cardLoading || (mode === "settings" && !dirty)}
      onClick={handleSubmit}
    >
      {copy.save}
    </Button>
  );

  if (embedded) {
    return (
      <section className="flex min-w-0 flex-col rounded-2xl bg-surface p-4 sm:p-5">
        <h2 id={titleId} className="mb-4 text-sm font-semibold text-ink sm:text-base">
          {copy.title}
        </h2>
        {fields}
        {hideSave ? null : (
          <div className="mt-4 flex justify-end max-sm:block">{saveButton}</div>
        )}
      </section>
    );
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/55"
        aria-label={copy.cancel}
        disabled={submitting}
        onClick={() => {
          if (!submitting) onClose();
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex w-full max-h-[min(92dvh,40rem)] max-w-lg flex-col overflow-hidden rounded-t-2xl bg-surface sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 px-4 pt-4 pb-2 sm:px-5 sm:pt-5">
          <h2
            id={titleId}
            className="font-display text-lg font-semibold tracking-tight text-ink sm:text-xl"
          >
            {copy.title}
          </h2>
          <button
            type="button"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink disabled:opacity-50"
            aria-label={copy.cancel}
            disabled={submitting}
            onClick={onClose}
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5">
          {fields}
        </div>

        <div
          className={cn(
            "shrink-0 px-4 pb-4 pt-2 sm:px-5 sm:pb-5",
            mode === "settings" && "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
          )}
        >
          {mode === "settings" ? (
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-full px-4 text-sm font-semibold sm:min-w-[7rem]"
              disabled={submitting}
              onClick={onClose}
            >
              {copy.cancel}
            </Button>
          ) : null}
          {saveButton}
        </div>
      </div>
    </div>
  );
}
