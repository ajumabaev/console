"use client";

import { Check, ExternalLink, ImagePlus, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import {
  PaymentMethodBody,
  digitsOnly as paymentDigitsOnly,
  validatePaymentMethodFields,
  type PaymentMethodFieldsCopy,
  type PaymentMethodPayload,
} from "@/components/dashboard/payment-method-modal";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/password-field";
import { showToast } from "@/components/toast/toast-provider";
import type { DashboardCopy } from "@/content/dashboard/messages";
import { ApiError } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { useDashboardLayer } from "@/lib/dashboard-layer";
import { prepareProductCoverFile } from "@/lib/image-square";
import { formatUzs } from "@/lib/format";
import type { MarketSetup } from "@/types/api";

type MarketGatePhase = "form" | "payment" | "firstProduct" | "success";

type MarketGateModalProps = {
  open: boolean;
  /** When true, form/payment phases cannot be dismissed (setup still required). */
  blocking: boolean;
  copy: DashboardCopy["marketGate"];
  initial: MarketSetup | null;
  botUsername?: string;
  submitting?: boolean;
  savingPayment?: boolean;
  publishing?: boolean;
  onContinueSetup: (payload: {
    name: string;
    description: string;
    bot_token: string;
    bot_username: string;
  }) => void | Promise<void>;
  onSavePayment: (
    payload: PaymentMethodPayload,
  ) => void | Promise<void | MarketSetup>;
  onPublishProduct: (payload: {
    name: string;
    price: string;
    photo: File | null;
  }) => void | Promise<void>;
  onClose: () => void;
};

const fieldClass =
  "min-h-11 w-full rounded-full border border-transparent bg-inset px-4 py-2.5 text-sm text-ink outline-none transition-[box-shadow,border-color] focus-visible:ring-2 focus-visible:ring-accent/40";

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

function telegramBotHref(username: string): string | null {
  const cleaned = username.trim().replace(/^@/, "");
  if (!cleaned) return null;
  return `https://t.me/${cleaned}`;
}

function resolveOpenPhase(initial: MarketSetup | null, blocking: boolean): MarketGatePhase {
  // Token alone is not enough — start_bot may have failed after save.
  if (
    initial?.has_token &&
    initial.bot_running &&
    !initial.has_payment_method
  ) {
    return "payment";
  }
  if (!blocking) return "firstProduct";
  return "form";
}

function toPaymentFieldsCopy(
  copy: DashboardCopy["marketGate"],
): PaymentMethodFieldsCopy {
  return {
    title: copy.paymentTitle,
    tabCard: copy.tabCard,
    tabProvider: copy.tabProvider,
    cardNumber: copy.cardNumber,
    holderFirstName: copy.holderFirstName,
    holderLastName: copy.holderLastName,
    networkLabel: copy.networkLabel,
    save: copy.paymentSave,
    cancel: copy.skip,
    fillData: copy.fillData,
    validation: {
      cardNumberRequired: copy.validation.cardNumberRequired,
      cardNumberInvalid: copy.validation.cardNumberInvalid,
      holderFirstRequired: copy.validation.holderFirstRequired,
      holderLastRequired: copy.validation.holderLastRequired,
    },
  };
}

export function MarketGateModal({
  open,
  blocking,
  copy,
  initial,
  botUsername = "",
  submitting = false,
  savingPayment = false,
  publishing = false,
  onContinueSetup,
  onSavePayment,
  onPublishProduct,
  onClose,
}: MarketGateModalProps) {
  const titleId = useId();
  const nameErrorId = useId();
  const tokenErrorId = useId();
  const productNameErrorId = useId();
  const productPriceErrorId = useId();
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [phase, setPhase] = useState<MarketGatePhase>("form");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [botToken, setBotToken] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [cardNumber, setCardNumber] = useState("");
  const [holderFirst, setHolderFirst] = useState("");
  const [holderLast, setHolderLast] = useState("");
  const [paymentErrors, setPaymentErrors] = useState<Record<string, string>>(
    {},
  );

  const [productName, setProductName] = useState("");
  const [productPrice, setProductPrice] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [productErrors, setProductErrors] = useState<Record<string, string>>(
    {},
  );

  useDashboardLayer(open, onClose, { sticky: blocking });

  useEffect(() => {
    if (!open) {
      setPhase("form");
      setName("");
      setDescription("");
      setBotToken("");
      setErrors({});
      setCardNumber("");
      setHolderFirst("");
      setHolderLast("");
      setPaymentErrors({});
      setProductName("");
      setProductPrice("");
      setProductErrors({});
      setPhotoFile(null);
      setPhotoPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      return;
    }
    setName(initial?.store_name || "");
    setDescription(initial?.description || "");
    setHolderFirst(initial?.payment_method?.holder_first_name || "");
    setHolderLast(initial?.payment_method?.holder_last_name || "");
    setPhase(resolveOpenPhase(initial, blocking));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps -- hydrate once on open

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (submitting || savingPayment || publishing) return;
      // Never dismiss form/payment via Esc — avoids race after payment save
      // when required flips false before phase advances to firstProduct.
      if (phase === "form" || phase === "payment") return;
      if (phase === "firstProduct") {
        setPhase("success");
        return;
      }
      onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, phase, submitting, savingPayment, publishing, onClose]);

  if (!open) return null;

  const tokenRequired = !initial?.has_token;
  // Form/payment stay non-dismissible even if `blocking` flips false right
  // after PUT payment-method (parent sets required=false before phase change).
  const dismissible = phase === "firstProduct" || phase === "success";
  const busy = submitting || savingPayment || publishing;
  const botHref = telegramBotHref(botUsername || initial?.bot_username || "");
  const paymentCopy = toPaymentFieldsCopy(copy);

  const clearError = (key: string) => {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const clearPaymentError = (key: string) => {
    setPaymentErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const clearProductError = (key: string) => {
    setProductErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const validateSetup = () => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = copy.validation.nameRequired;
    if (tokenRequired && !botToken.trim()) {
      next.bot_token = copy.validation.botTokenRequired;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const validateProduct = () => {
    const next: Record<string, string> = {};
    if (!productName.trim()) {
      next.name = copy.validation.productNameRequired;
    }
    if (!productPrice.trim()) {
      next.price = copy.validation.productPriceRequired;
    }
    setProductErrors(next);
    return Object.keys(next).length === 0;
  };

  const removePhoto = () => {
    setPhotoFile(null);
    setPhotoPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (photoInputRef.current) photoInputRef.current.value = "";
  };

  const onPhotoChange = (file: File | null) => {
    if (!file || !file.type.startsWith("image/")) return;
    void (async () => {
      try {
        const prepared = await prepareProductCoverFile(file);
        setPhotoFile(prepared);
        setPhotoPreview((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(prepared);
        });
      } catch {
        /* ignore unreadable image */
      }
    })();
  };

  const handleDismiss = () => {
    if (busy) return;
    if (phase === "form" || phase === "payment") return;
    if (phase === "firstProduct") {
      setPhase("success");
      return;
    }
    onClose();
  };

  const titleText =
    phase === "success"
      ? copy.productSuccessTitle
      : phase === "firstProduct"
        ? copy.firstProductTitle
        : phase === "payment"
          ? copy.paymentTitle
          : copy.title;

  return (
    <div className="fixed inset-0 z-[85] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/55"
        aria-label={dismissible ? "Close" : undefined}
        disabled={!dismissible || busy}
        onClick={handleDismiss}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "relative z-10 flex w-full flex-col overflow-hidden rounded-t-2xl bg-surface sm:rounded-2xl",
          phase === "success"
            ? "h-[min(94dvh,28rem)] max-w-[min(100%,24rem)] sm:h-[28rem]"
            : phase === "firstProduct"
              ? "max-h-[min(92dvh,36rem)] max-w-lg"
              : "max-h-[min(92dvh,40rem)] max-w-lg",
        )}
      >
        <div
          className={cn(
            "flex shrink-0 items-start justify-between gap-3 px-4 sm:px-5",
            phase === "success"
              ? "pt-5 pb-2 sm:pt-6"
              : phase === "payment"
                ? "pt-4 pb-2 sm:pt-5"
                : "border-b border-border py-3.5",
          )}
        >
          <div className="min-w-0">
            {phase === "success" ? (
              <span id={titleId} className="sr-only">
                {titleText}
              </span>
            ) : (
              <h2
                id={titleId}
                className="font-display text-lg font-semibold tracking-tight text-ink sm:text-xl"
              >
                {titleText}
              </h2>
            )}
          </div>
          {dismissible ? (
            <button
              type="button"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink disabled:opacity-50"
              aria-label="Close"
              disabled={busy}
              onClick={handleDismiss}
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
                  {copy.productSuccessTitle}
                </p>
                <p className="mt-2 max-w-[18rem] text-sm leading-relaxed text-muted">
                  {copy.productSuccessText}
                </p>
              </div>
            </div>
            {botHref ? (
              <Button
                type="button"
                variant="accent"
                className="mt-6 h-11 w-full rounded-full text-sm font-semibold"
                onClick={() => {
                  window.open(botHref, "_blank", "noopener,noreferrer");
                  onClose();
                }}
              >
                <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
                {copy.openBot}
              </Button>
            ) : (
              <Button
                type="button"
                variant="accent"
                className="mt-6 h-11 w-full rounded-full text-sm font-semibold"
                onClick={onClose}
              >
                <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
                {copy.openBot}
              </Button>
            )}
          </div>
        ) : phase === "firstProduct" ? (
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(event) => {
              event.preventDefault();
              if (busy || !validateProduct()) return;
              void Promise.resolve(
                onPublishProduct({
                  name: productName.trim(),
                  price: productPrice.trim(),
                  photo: photoFile,
                }),
              )
                .then(() => {
                  setPhase("success");
                })
                .catch(() => {
                  /* parent toasts */
                });
            }}
          >
            <div className="space-y-3.5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
              <div className="space-y-1.5">
                <span className="text-sm font-medium text-ink">{copy.photo}</span>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    onPhotoChange(e.target.files?.[0] ?? null);
                  }}
                />
                {photoPreview ? (
                  <div className="relative mx-auto aspect-square w-28 overflow-hidden rounded-2xl bg-inset">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoPreview}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white transition-opacity hover:opacity-90"
                      aria-label={copy.photoRemove}
                      disabled={busy}
                      onClick={removePhoto}
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => photoInputRef.current?.click()}
                    className="flex h-28 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-inset text-sm font-medium text-muted transition-colors hover:text-ink disabled:opacity-50"
                  >
                    <ImagePlus className="h-5 w-5" strokeWidth={1.75} />
                    {copy.photoAdd}
                  </button>
                )}
              </div>

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-ink">
                  {copy.productName}
                </span>
                <input
                  className={cn(
                    fieldClass,
                    productErrors.name && "ring-2 ring-danger/50",
                  )}
                  value={productName}
                  onChange={(e) => {
                    setProductName(e.target.value);
                    clearProductError("name");
                  }}
                  aria-invalid={Boolean(productErrors.name)}
                  aria-describedby={
                    productErrors.name ? productNameErrorId : undefined
                  }
                  disabled={busy}
                  maxLength={128}
                />
                {productErrors.name ? (
                  <span id={productNameErrorId} className="text-xs text-danger">
                    {productErrors.name}
                  </span>
                ) : null}
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-ink">
                  {copy.productPrice}
                </span>
                <div className="flex items-center gap-2">
                  <input
                    className={cn(
                      fieldClass,
                      "min-w-0 flex-1",
                      productErrors.price && "ring-2 ring-danger/50",
                    )}
                    inputMode="numeric"
                    value={
                      productPrice ? formatUzs(productPrice) : productPrice
                    }
                    onChange={(e) => {
                      setProductPrice(digitsOnly(e.target.value));
                      clearProductError("price");
                    }}
                    aria-invalid={Boolean(productErrors.price)}
                    aria-describedby={
                      productErrors.price ? productPriceErrorId : undefined
                    }
                    disabled={busy}
                  />
                  <span className="shrink-0 text-sm font-medium text-muted">
                    UZS
                  </span>
                </div>
                {productErrors.price ? (
                  <span id={productPriceErrorId} className="text-xs text-danger">
                    {productErrors.price}
                  </span>
                ) : null}
              </label>
            </div>

            <div className="space-y-2 border-t border-border px-4 py-3.5 sm:px-5">
              <Button
                type="submit"
                variant="accent"
                className="h-11 w-full rounded-full text-sm font-semibold"
                loading={publishing}
                disabled={busy}
              >
                {copy.publish}
              </Button>
              <button
                type="button"
                className="inline-flex h-10 w-full items-center justify-center rounded-full bg-inset text-sm font-medium text-muted transition-colors hover:text-ink disabled:opacity-50"
                disabled={busy}
                onClick={() => setPhase("success")}
              >
                {copy.skip}
              </button>
            </div>
          </form>
        ) : phase === "payment" ? (
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(event) => {
              event.preventDefault();
              if (savingPayment) return;
              const payload: PaymentMethodPayload = {
                card_number: paymentDigitsOnly(cardNumber),
                holder_first_name: holderFirst.trim(),
                holder_last_name: holderLast.trim(),
              };
              const nextErrors = validatePaymentMethodFields(payload);
              setPaymentErrors(nextErrors);
              if (Object.keys(nextErrors).length > 0) {
                showToast(copy.fillData, "error");
                return;
              }
              void Promise.resolve(onSavePayment(payload))
                .then((next) => {
                  if (next && typeof next === "object" && "required" in next) {
                    if (!next.required) setPhase("firstProduct");
                    return;
                  }
                  setPhase("firstProduct");
                })
                .catch(() => {
                  /* parent toasts */
                });
            }}
          >
            <div className="overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
              <PaymentMethodBody
                copy={paymentCopy}
                cardNumber={cardNumber}
                firstName={holderFirst}
                lastName={holderLast}
                errors={paymentErrors}
                disabled={busy}
                onCardNumber={setCardNumber}
                onFirstName={setHolderFirst}
                onLastName={setHolderLast}
                onClearError={clearPaymentError}
              />
            </div>
            <div className="px-4 pb-4 pt-2 sm:px-5 sm:pb-5">
              <Button
                type="submit"
                variant="accent"
                className="h-11 w-full rounded-full text-sm font-semibold"
                loading={savingPayment}
                disabled={busy}
              >
                {copy.paymentSave}
              </Button>
            </div>
          </form>
        ) : (
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(event) => {
              event.preventDefault();
              if (submitting || !validateSetup()) return;
              void Promise.resolve(
                onContinueSetup({
                  name: name.trim(),
                  description: description.trim(),
                  bot_token: botToken.trim(),
                  bot_username: "",
                }),
              )
                .then(() => {
                  setPhase("payment");
                })
                .catch((error: unknown) => {
                  if (!(error instanceof ApiError)) return;
                  // Never surface English API/Telegram detail (e.g. "Not found").
                  if (error.code === "TELEGRAM_GET_ME_FAILED") {
                    setErrors((prev) => ({
                      ...prev,
                      bot_token: copy.botTokenInvalid,
                    }));
                    return;
                  }
                  if (error.code === "BOT_START_FAILED") {
                    setErrors((prev) => ({
                      ...prev,
                      bot_token: copy.botStartFailed,
                    }));
                    return;
                  }
                  if (error.code === "BOT_TOKEN_ALREADY_IN_USE") {
                    setErrors((prev) => ({
                      ...prev,
                      bot_token: copy.botTokenInUse,
                    }));
                    return;
                  }
                  if (
                    error.code === "NOT_FOUND" ||
                    error.status === 404
                  ) {
                    setErrors((prev) => ({
                      ...prev,
                      bot_token: copy.botTokenInvalid,
                    }));
                  }
                });
            }}
          >
            <div className="space-y-3.5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-ink">
                  {copy.storeName}
                </span>
                <input
                  className={cn(
                    fieldClass,
                    errors.name && "ring-2 ring-danger/50",
                  )}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    clearError("name");
                  }}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? nameErrorId : undefined}
                  autoComplete="organization"
                  disabled={submitting}
                  maxLength={128}
                />
                {errors.name ? (
                  <span id={nameErrorId} className="text-xs text-danger">
                    {errors.name}
                  </span>
                ) : null}
              </label>

              <label className="block space-y-1.5">
                <span className="flex items-baseline gap-1.5 text-sm font-medium text-ink">
                  {copy.description}
                  <span className="text-xs font-medium text-muted">
                    {copy.descriptionOptional}
                  </span>
                </span>
                <textarea
                  className="min-h-[5.5rem] w-full resize-none rounded-2xl border border-transparent bg-inset px-4 py-3 text-sm text-ink outline-none transition-[box-shadow,border-color] focus-visible:ring-2 focus-visible:ring-accent/40"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={submitting}
                  maxLength={200}
                />
              </label>

              <PasswordField
                id="market-gate-bot-token"
                label={copy.botToken}
                labelAction={
                  <a
                    href="https://t.me/BotFather"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-accent transition-opacity hover:opacity-80"
                  >
                    {copy.getToken}
                  </a>
                }
                value={botToken}
                onChange={(e) => {
                  setBotToken(e.target.value);
                  clearError("bot_token");
                }}
                showLabel={copy.showToken}
                hideLabel={copy.hideToken}
                tone="canvas"
                disabled={submitting}
                autoComplete="off"
                error={errors.bot_token}
                errorId={tokenErrorId}
                className={cn(errors.bot_token && "ring-2 ring-danger/50")}
              />
            </div>

            <div className="border-t border-border px-4 py-3.5 sm:px-5">
              <Button
                type="submit"
                variant="accent"
                className="h-11 w-full rounded-full text-sm font-semibold"
                loading={submitting}
                disabled={submitting}
              >
                {copy.continue}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
