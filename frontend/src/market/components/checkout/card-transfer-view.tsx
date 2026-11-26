"use client";

import { Copy, FileText, ImagePlus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ActionSheet } from "@/market/components/drawers/action-sheet";
import { Button } from "@/market/components/ui/button";
import { useLocalizedRouter } from "@/market/components/ui/localized-link";
import { CheckoutPageSkeleton } from "@/market/components/ui/skeleton";
import { showToast } from "@/market/components/toast/toast-provider";
import {
  fetchCardCheckout,
  maskCardNumberForDisplay,
  type CardCheckoutSession,
} from "@/market/lib/checkout";
import { cn } from "@/market/lib/cn";
import { formatMoney } from "@/market/lib/format";
import { useBottomCta } from "@/market/lib/hooks/use-bottom-cta";
import { usePageHeaderTitle } from "@/market/lib/hooks/use-page-header-title";
import { dictionaries } from "@/market/lib/i18n";
import { setCheckoutFlowLock } from "@/market/lib/checkout-flow";
import { stashPendingCardConfirm } from "@/market/lib/card-confirm-pending";
import {
  readCheckoutPaymentId,
} from "@/market/lib/checkout-stack-session";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { useDisplayCurrency } from "@/market/lib/use-display-currency";
import {
  isPaymentReceiptImage,
  PAYMENT_RECEIPT_ACCEPT,
  validatePaymentReceiptFile,
} from "@/market/lib/payment-receipt-file";

async function copyText(value: string): Promise<boolean> {
  const text = value.trim();
  if (!text) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

function CopyIconButton({
  label,
  onCopy,
  copiedLabel,
}: {
  label: string;
  onCopy: () => void;
  copiedLabel: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      title={copied ? copiedLabel : label}
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream text-ink transition-opacity"
      onClick={() => {
        onCopy();
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }}
    >
      <Copy className={cn("h-[18px] w-[18px]", copied && "text-gold")} strokeWidth={2} />
    </button>
  );
}

function TransferRow({
  label,
  value,
  copyValue,
  copyLabel,
  copiedLabel,
}: {
  label: string;
  value: string;
  copyValue: string;
  copyLabel: string;
  copiedLabel: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <p className="font-sans text-[13px] font-medium tracking-body text-muted sm:text-[14px]">{label}</p>
        <p className="mt-1.5 break-all font-display text-[16px] font-bold tracking-price text-ink">
          {value}
        </p>
      </div>
      <CopyIconButton
        label={copyLabel}
        copiedLabel={copiedLabel}
        onCopy={() => {
          void copyText(copyValue).then((ok) => {
            if (ok) showToast(copiedLabel, "success", 1600);
          });
        }}
      />
    </div>
  );
}

export function CardTransferView() {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const router = useLocalizedRouter();
  const searchParams = useSearchParams();
  const paymentId =
    (searchParams?.get("payment") || "").trim() || readCheckoutPaymentId() || "";
  const { currency } = useDisplayCurrency();
  const [session, setSession] = useState<CardCheckoutSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [receiptLabel, setReceiptLabel] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  usePageHeaderTitle(t.cardTransferTitle, { loading: loading && !session });

  const amountDisplay = useMemo(() => {
    if (!session) return "";
    return formatMoney(session.amount, session.currency || currency, null, locale);
  }, [currency, locale, session]);

  const cardDigits = session?.card?.number?.replace(/\D/g, "") || "";
  const cardDisplay = maskCardNumberForDisplay(cardDigits);
  const holderName = (session?.card?.holder_name || "").trim();

  const load = useCallback(async () => {
    if (!paymentId) {
      router.replace("/checkout");
      return;
    }
    setLoading(true);
    try {
      const data = await fetchCardCheckout(paymentId);
      if (data.already_paid && data.order_id) {
        router.replace(`/orders/${data.order_id}/success`);
        return;
      }
      setSession(data);
    } catch {
      showToast(t.cardTransferLoadFailed, "error");
      router.replace("/checkout");
    } finally {
      setLoading(false);
    }
  }, [paymentId, router, t.cardTransferLoadFailed]);

  useEffect(() => {
    setCheckoutFlowLock(true);
    void load();
  }, [load]);

  useEffect(() => {
    return () => {
      if (receiptPreview?.startsWith("blob:")) URL.revokeObjectURL(receiptPreview);
    };
  }, [receiptPreview]);

  const onPickReceipt = (file: File | null) => {
    if (!file) return;
    if (!validatePaymentReceiptFile(file)) {
      showToast(t.cardTransferReceiptInvalid, "error");
      return;
    }
    setReceiptFile(file);
    if (receiptPreview?.startsWith("blob:")) URL.revokeObjectURL(receiptPreview);
    if (isPaymentReceiptImage(file)) {
      setReceiptPreview(URL.createObjectURL(file));
      setReceiptLabel(null);
    } else {
      setReceiptPreview(null);
      setReceiptLabel(file.name.trim() || "receipt.pdf");
    }
  };

  const onConfirm = useCallback(() => {
    if (!paymentId || confirming) return;
    if (!receiptFile) {
      showToast(t.cardTransferReceiptRequired, "error");
      return;
    }
    setConfirming(true);
    stashPendingCardConfirm(paymentId, receiptFile);
    setConfirmOpen(false);
    setCheckoutFlowLock(true);
    router.push("/orders/placing/success");
  }, [
    confirming,
    paymentId,
    receiptFile,
    router,
    t.cardTransferReceiptRequired,
  ]);

  const openConfirm = useCallback(() => setConfirmOpen(true), []);

  useBottomCta({
    enabled: Boolean(session) && !confirmOpen,
    label: t.cardTransferPaidCta,
    onClick: openConfirm,
    stack: true,
    detail: t.cardTransferAmount,
    detailValue: amountDisplay,
    accent: true,
  });

  if (loading && !session) {
    return <CheckoutPageSkeleton />;
  }

  if (!session) {
    return <CheckoutPageSkeleton />;
  }

  return (
    <>
      <main className="flex min-h-[calc(100dvh-var(--header-h))] flex-col bg-stone">
        <div className="site-wrap flex flex-1 flex-col gap-5 pt-6 pb-6">
          <section className="mx-auto w-full max-w-[48rem] rounded-[1.4rem] bg-[var(--card-bg)] p-2 sb-elev-card">
            <div className="space-y-5 px-3 py-5 sm:px-4 sm:py-6">
              <TransferRow
                label={t.cardTransferAmount}
                value={amountDisplay}
                copyValue={String(session.amount).replace(/\D/g, "") || session.amount}
                copyLabel={t.cardTransferCopy}
                copiedLabel={t.cardTransferCopied}
              />
              <div className="h-px bg-ink/[0.07]" aria-hidden />
              <TransferRow
                label={t.cardTransferCardNumber}
                value={cardDisplay}
                copyValue={cardDigits}
                copyLabel={t.cardTransferCopy}
                copiedLabel={t.cardTransferCopied}
              />
              {holderName ? (
                <>
                  <div className="h-px bg-ink/[0.07]" aria-hidden />
                  <TransferRow
                    label={t.cardTransferHolder}
                    value={holderName}
                    copyValue={holderName}
                    copyLabel={t.cardTransferCopy}
                    copiedLabel={t.cardTransferCopied}
                  />
                </>
              ) : null}
            </div>
          </section>
        </div>
      </main>

      <ActionSheet
        open={confirmOpen}
        title={t.cardTransferConfirmTitle}
        onClose={() => {
          if (confirming) return;
          setConfirmOpen(false);
        }}
        maxHeight="min(88dvh, var(--app-height, 100dvh))"
        footer={
          <Button
            type="button"
            className="w-full !bg-gold !text-[var(--on-gold)] sb-elev-card"
            loading={confirming}
            disabled={!receiptFile || confirming}
            onClick={() => void onConfirm()}
          >
            {t.cardTransferConfirmCta}
          </Button>
        }
      >
        <div className="space-y-4 pb-5">
          <input
            ref={fileRef}
            type="file"
            accept={PAYMENT_RECEIPT_ACCEPT}
            aria-label={t.cardTransferReceiptAdd}
            className="sr-only"
            onChange={(event) => onPickReceipt(event.target.files?.[0] || null)}
          />
          <button
            type="button"
            disabled={confirming}
            className={cn(
              "relative mx-auto flex aspect-square w-full max-w-[min(100%,18rem)] min-h-[12.5rem] flex-col items-center justify-center gap-2.5 overflow-hidden rounded-[1.4rem] bg-[var(--card-bg)] sb-elev-card transition-colors",
              "",
            )}
            onClick={() => fileRef.current?.click()}
          >
            {receiptPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={receiptPreview}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : receiptLabel ? (
              <div className="flex w-full min-w-0 flex-col items-center gap-2 px-5 text-center">
                <FileText className="h-8 w-8 text-ink" strokeWidth={1.75} />
                <span className="line-clamp-2 block w-full min-w-0 break-all font-sans text-[14px] font-medium tracking-body text-ink">
                  {receiptLabel}
                </span>
              </div>
            ) : (
              <>
                <ImagePlus className="h-8 w-8 text-gold" strokeWidth={1.75} />
                <span className="font-sans text-[14px] font-medium tracking-body text-ink">
                  {t.cardTransferReceiptAdd}
                </span>
              </>
            )}
          </button>
        </div>
      </ActionSheet>
    </>
  );
}