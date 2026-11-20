import { apiFetch } from "@/market/lib/api";
import type { PublicConfig } from "@/market/lib/catalog";
import { isDesignMode } from "@/market/lib/design-mode";
import { isLocale, localizePath } from "@/market/lib/i18n/locale";

export type PaymentMethodId = "click" | "payme";

export type PaymentMethod = {
  id: PaymentMethodId;
  labelKey: string;
  iconSrc?: string;
};

export type PaymentMethodAvailability = {
  id: PaymentMethodId;
  available: boolean;
  /** Toggle on but last real inPAY call failed — faded, still tappable. */
  degraded: boolean;
  labelKey: string;
  iconSrc?: string;
};

export const PAYMENT_METHODS: PaymentMethod[] = [
  { id: "click", labelKey: "paymentMethodClick", iconSrc: "/images/payments/click.svg" },
  { id: "payme", labelKey: "paymentMethodPayme", iconSrc: "/images/payments/payme.svg" },
];

const METHOD_META = Object.fromEntries(PAYMENT_METHODS.map((m) => [m.id, m])) as Record<
  PaymentMethodId,
  PaymentMethod
>;

export function resolvePaymentMethods(
  config: PublicConfig | null | undefined,
): PaymentMethodAvailability[] {
  // Design mode: layout reads real /public/config (inPAY often unconfigured →
  // available:false). Client mocks handle pay — always show Click + Payme in UI.
  if (isDesignMode()) {
    return PAYMENT_METHODS.map((meta) => ({
      id: meta.id,
      labelKey: meta.labelKey,
      iconSrc: meta.iconSrc,
      available: true,
      degraded: false,
    }));
  }

  const fromConfig = config?.payment_methods;
  if (Array.isArray(fromConfig) && fromConfig.length > 0) {
    const byId = new Map(
      fromConfig.map((m) => [
        m.id,
        {
          available: Boolean(m.available),
          degraded: Boolean(m.degraded),
        },
      ]),
    );
    return PAYMENT_METHODS.map((meta) => {
      const row = byId.get(meta.id);
      return {
        id: meta.id,
        labelKey: meta.labelKey,
        iconSrc: meta.iconSrc,
        available: row?.available ?? false,
        degraded: row?.degraded ?? false,
      };
    });
  }
  // Fallback before config loads: both methods shown.
  return PAYMENT_METHODS.map((meta) => ({
    id: meta.id,
    labelKey: meta.labelKey,
    iconSrc: meta.iconSrc,
    available: true,
    degraded: false,
  }));
}

/** Open Click/Payme checkout in Telegram browser when possible. */
export function openExternalPayUrl(url: string) {
  const cleaned = url.trim();
  if (!cleaned) return;
  const tg = typeof window !== "undefined" ? window.Telegram?.WebApp : undefined;
  if (tg?.openLink) {
    try {
      tg.openLink(cleaned);
      return;
    } catch {
      // fall through
    }
  }
  window.location.assign(cleaned);
}

export type PayRedirectResult =
  | { kind: "redirect"; payUrl: string; paymentId?: string }
  | { kind: "already_paid"; orderId: string; paymentId?: string };

/** Create inPAY invoice for an order and return the provider pay URL (or already_paid). */
export async function createPaymentRedirect(
  orderId: string | number,
  method: PaymentMethodId,
): Promise<PayRedirectResult> {
  const id = String(orderId);
  const data = await apiFetch<{
    pay_url?: string;
    already_paid?: boolean;
    order_id?: string;
    payment_id?: string;
  }>(`/orders/${encodeURIComponent(id)}/pay`, {
    method: "POST",
    body: JSON.stringify({ method }),
  });
  if (data?.already_paid) {
    return {
      kind: "already_paid",
      orderId: data.order_id || id,
      paymentId: data.payment_id,
    };
  }
  if (!data?.pay_url) {
    throw new Error("Missing pay URL");
  }
  return { kind: "redirect", payUrl: data.pay_url, paymentId: data.payment_id };
}

/** Fallback orders page when invoice creation is skipped. */
export function paymentRedirectUrl(orderId: string, method: PaymentMethodId, locale: string): string {
  // localizePath adds `/s/{slug}/{locale}` when storefront slug is active.
  const loc = isLocale(locale) ? locale : "en";
  const localized = localizePath(`/orders/${encodeURIComponent(orderId)}`, loc);
  const joiner = localized.includes("?") ? "&" : "?";
  return `${localized}${joiner}payment=${method}`;
}

export function paymentMethodMeta(id: PaymentMethodId): PaymentMethod {
  return METHOD_META[id];
}
