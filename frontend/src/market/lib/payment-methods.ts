import { apiFetch } from "@/market/lib/api";
import type { PublicConfig } from "@/market/lib/catalog";
import { isDesignMode } from "@/market/lib/design-mode";
import { isLocale, localizePath } from "@/market/lib/i18n/locale";

export type PaymentMethodId = "card" | "click" | "payme";

export type PaymentMethod = {
  id: PaymentMethodId;
  labelKey: string;
  iconSrc?: string;
  iconSrcs?: string[];
  /** Phosphor icon for card (no Visa/Mastercard art). */
  iconPhosphor?: "credit-card";
};

export type PaymentMethodAvailability = {
  id: PaymentMethodId;
  available: boolean;
  /** Toggle on but last real inPAY call failed — faded, still tappable. */
  degraded: boolean;
  labelKey: string;
  iconSrc?: string;
  iconSrcs?: string[];
  iconPhosphor?: "credit-card";
};

/** Card first when pay UI is shown; Click/Payme mirror NikoVella (often unavailable). */
export const PAYMENT_METHODS: PaymentMethod[] = [
  {
    id: "card",
    labelKey: "paymentMethodCard",
    iconPhosphor: "credit-card",
  },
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
  const fromConfig = config?.payment_methods;
  const byId = new Map(
    (Array.isArray(fromConfig) ? fromConfig : []).map((m) => [
      String(m.id),
      {
        available: Boolean(m.available),
        degraded: Boolean(m.degraded),
      },
    ]),
  );

  // Design mode: keep Click/Payme mockable only when config marks them on.
  // Default (no seller config) = nothing available → checkout “Continue” places order.
  if (isDesignMode() && byId.size === 0) {
    return PAYMENT_METHODS.map((meta) => ({
      id: meta.id,
      labelKey: meta.labelKey,
      iconSrc: meta.iconSrc,
      iconSrcs: meta.iconSrcs,
      iconPhosphor: meta.iconPhosphor,
      available: false,
      degraded: false,
    }));
  }

  return PAYMENT_METHODS.map((meta) => {
    const row = byId.get(meta.id);
    return {
      id: meta.id,
      labelKey: meta.labelKey,
      iconSrc: meta.iconSrc,
      iconSrcs: meta.iconSrcs,
      iconPhosphor: meta.iconPhosphor,
      available: row?.available ?? false,
      degraded: row?.degraded ?? false,
    };
  });
}

/** True when the seller enabled at least one checkout payment method. */
export function hasEnabledPaymentMethods(
  methods: PaymentMethodAvailability[] | null | undefined,
): boolean {
  return (methods || []).some((m) => m.available);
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
  const loc = isLocale(locale) ? locale : "en";
  const localized = localizePath(`/orders/${encodeURIComponent(orderId)}`, loc);
  const joiner = localized.includes("?") ? "&" : "?";
  return `${localized}${joiner}payment=${method}`;
}

export function paymentMethodMeta(id: PaymentMethodId): PaymentMethod {
  return METHOD_META[id];
}
