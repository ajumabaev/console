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
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-ink transition-opacity hover:opacity-80"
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
        <p className="font-sans text-[12px] font-normal tracking-wide text-muted">{label}</p>
        <p className="mt-1.5 break-all font-display text-[17px] font-bold tracking-tight text-ink">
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
  });

  if (loading && !session) {
    return <CheckoutPageSkeleton />;
  }

  if (!session) {
    return <CheckoutPageSkeleton />;
  }

  return (
    <>
      <main className="flex min-h-dvh flex-col bg-stone">
        <section className="overflow-hidden rounded-b-card bg-cream">
          <div className="px-4 py-8 sm:px-6">
            <div className="mx-auto w-full max-w-[48rem] space-y-8">
              <TransferRow
                label={t.cardTransferAmount}
                value={amountDisplay}
                copyValue={String(session.amount).replace(/\D/g, "") || session.amount}
                copyLabel={t.cardTransferCopy}
                copiedLabel={t.cardTransferCopied}
              />
              <div className="h-px bg-ink/10" aria-hidden />
              <TransferRow
                label={t.cardTransferCardNumber}
                value={cardDisplay}
                copyValue={cardDigits}
                copyLabel={t.cardTransferCopy}
                copiedLabel={t.cardTransferCopied}
              />
              {holderName ? (
                <>
                  <div className="h-px bg-ink/10" aria-hidden />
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
          </div>
        </section>
        <div className="h-2.5 shrink-0 flex-1 bg-stone" aria-hidden />
      </main>

      <ActionSheet
        open={confirmOpen}
        title={t.cardTransferConfirmTitle}
        onClose={() => {
          if (confirming) return;
          setConfirmOpen(false);
        }}
        fill
        maxHeight="min(88dvh, var(--app-height, 100dvh))"
        footer={
          <Button
            type="button"
            className="w-full"
            loading={confirming}
            disabled={!receiptFile || confirming}
            onClick={() => void onConfirm()}
          >
            {t.cardTransferConfirmCta}
          </Button>
        }
      >
        <div className="space-y-4 pb-4">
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
              "relative mx-auto flex aspect-square w-full max-w-[min(100%,18rem)] min-h-[12.5rem] flex-col items-center justify-center gap-2.5 overflow-hidden rounded-card border border-dashed border-ink/20 bg-surface transition-colors",
              "hover:border-ink/30",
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
              <div className="flex flex-col items-center gap-2 px-4 text-center">
                <FileText className="h-8 w-8 text-ink" strokeWidth={1.75} />
                <span className="line-clamp-2 font-sans text-[14px] font-medium tracking-wide text-ink">
                  {receiptLabel}
                </span>
              </div>
            ) : (
              <>
                <ImagePlus className="h-8 w-8 text-ink" strokeWidth={1.75} />
                <span className="font-sans text-[14px] font-medium tracking-wide text-ink">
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