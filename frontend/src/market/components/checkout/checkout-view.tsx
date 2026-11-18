"use client";

import { CaretRight, MapPin, User } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { useAuth } from "@/market/components/auth/auth-provider";
import { useCart } from "@/market/components/cart/cart-provider";
import { CartSummary } from "@/market/components/cart/cart-summary";
import { PaymentMethodRow } from "@/market/components/checkout/payment-method-row";
import { ActionSheet } from "@/market/components/drawers/action-sheet";
import { Cover } from "@/market/components/media/cover";
import { Button } from "@/market/components/ui/button";
import { PhoneField } from "@/market/components/ui/phone-field";
import { TextField } from "@/market/components/ui/text-field";
import { LocalizedLink, useLocalizedRouter } from "@/market/components/ui/localized-link";
import { CheckoutPageSkeleton } from "@/market/components/ui/skeleton";
import { enqueueAnalytics } from "@/market/lib/analytics";
import { ClientApiError } from "@/market/lib/api";
import { mediaUrl } from "@/market/lib/catalog";
import { startCheckoutPayment, fetchPayment, type ShippingAddress } from "@/market/lib/checkout";
import { cn } from "@/market/lib/cn";
import { useBottomCta } from "@/market/lib/hooks/use-bottom-cta";
import { dictionaries, t as translate } from "@/market/lib/i18n";
import { stripLocale } from "@/market/lib/i18n/locale";
import { isSyntheticEmail } from "@/market/lib/mask-email";
import { AUTH_BUSY_MIN_MS, withMinDelay } from "@/market/lib/min-delay";
import { useSiteConfig } from "@/market/components/site-config-provider";
import { showToast } from "@/market/components/toast/toast-provider";
import {
  openExternalPayUrl,
  type PaymentMethodId,
} from "@/market/lib/payment-methods";
import { formatUzPhone, isCompleteUzPhone } from "@/market/lib/phone-uz";
import { readCheckoutRecipient, saveCheckoutRecipient } from "@/market/lib/checkout-memory";
import { formatCheckoutEtaLabel } from "@/market/lib/orders";
import { readPickupSelection, type PickupSelection } from "@/market/lib/pickup-selection";
import { markQueryCacheStale } from "@/market/lib/query-cache";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { useDisplayCurrency } from "@/market/lib/use-display-currency";
import { prefetchMapBranches } from "@/market/lib/delivery";
import { prefetchYmaps } from "@/market/lib/yandex-maps";
import { usePathname } from "next/navigation";

const PAID_PAYMENT_STATUSES = new Set(["succeeded"]);

type ShipMethod = "bts_pickup" | "courier";
type ErrorField =
  | "firstName"
  | "email"
  | "phone"
  | "region"
  | "city"
  | "branch"
  | "method";

const CHECKOUT_ERROR_KEYS: Record<string, string> = {
  NAME_REQUIRED: "requiredField",
  CONTACT_REQUIRED: "checkoutContactRequired",
  INVALID_EMAIL: "invalidEmail",
  INVALID_PHONE: "invalidPhone",
  BRANCH_REQUIRED: "requiredField",
  DELIVERY_UNAVAILABLE: "requiredField",
  NETWORK_OFFLINE: "networkOffline",
  CART_EMPTY: "checkoutError",
  VARIANT_UNAVAILABLE: "checkoutError",
  OUT_OF_STOCK: "checkoutError",
};

function checkoutMessage(error: unknown, t: Record<string, string>, fallback: string) {
  if (error instanceof ClientApiError) {
    const key = CHECKOUT_ERROR_KEYS[error.code];
    if (key && t[key]) return t[key];
  }
  return fallback;
}

function CheckoutLegalConsent({ t }: { t: Record<string, string> }) {
  const template = t.checkoutLegalConsent;
  const [beforePrivacy, afterPrivacy = ""] = template.split("{privacy}");
  const [between, afterTerms = ""] = afterPrivacy.split("{terms}");

  return (
    <p className="mt-5 font-sans text-[12px] font-normal leading-relaxed tracking-wide text-muted">
      {beforePrivacy}
      <LocalizedLink
        href="/privacy"
        className="text-ink underline decoration-ink/30 underline-offset-2"
      >
        {t.privacyAgreement}
      </LocalizedLink>
      {between}
      <LocalizedLink href="/terms" className="text-ink underline decoration-ink/30 underline-offset-2">
        {t.userAgreement}
      </LocalizedLink>
      {afterTerms}
    </p>
  );
}

function fieldsForCheckoutError(code: string): ErrorField[] {
  switch (code) {
    case "NAME_REQUIRED":
      return ["firstName"];
    case "INVALID_EMAIL":
      return ["email"];
    case "INVALID_PHONE":
      return ["phone"];
    case "CONTACT_REQUIRED":
      return ["email", "phone"];
    case "BRANCH_REQUIRED":
      return ["branch"];
    case "DELIVERY_UNAVAILABLE":
      return ["method"];
    default:
      return [];
  }
}

function contactEmailFromUser(email: string | undefined | null) {
  const value = (email || "").trim();
  if (!value || isSyntheticEmail(value)) return "";
  return value;
}

function splitName(value: string) {
  const trimmed = value.trim();
  const index = trimmed.indexOf(" ");
  if (index < 0) return { first: trimmed, last: "" };
  return { first: trimmed.slice(0, index), last: trimmed.slice(index + 1).trim() };
}

export function CheckoutView() {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const pathname = usePathname() || "";
  const { user, loading: authLoading } = useAuth();
  const { paymentMethods, yandexMapsApiKey } = useSiteConfig();
  const availablePaymentMethods = useMemo(
    () => paymentMethods.filter((m) => m.available),
    [paymentMethods],
  );
  const { cart, loading: cartLoading, refresh: refreshCart, flushPending } = useCart();
  const { currency, formatUsd } = useDisplayCurrency();
  const router = useLocalizedRouter();
  const idempotency = useRef(
    typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `chk-${Date.now()}`,
  );
  const [pendingPaymentId, setPendingPaymentId] = useState<string | null>(null);
  const paymentCartFingerprint = useRef<string | null>(null);
  const goingToSuccessRef = useRef(false);

  const cartFingerprint = useMemo(
    () =>
      cart.items
        .filter((item) => !item.unavailable)
        .map((item) => `${item.id}:${item.quantity}`)
        .sort()
        .join("|"),
    [cart.items],
  );

  const initialName = splitName(user?.display_name || "");
  const [firstName, setFirstName] = useState(initialName.first);
  const [lastName, setLastName] = useState(initialName.last);
  const [phone, setPhone] = useState(formatUzPhone(user?.phone || ""));
  const [email, setEmail] = useState(contactEmailFromUser(user?.email));
  const [draftFirst, setDraftFirst] = useState(initialName.first);
  const [draftLast, setDraftLast] = useState(initialName.last);
  const [draftPhone, setDraftPhone] = useState(formatUzPhone(user?.phone || ""));
  const [recipientOpen, setRecipientOpen] = useState(false);
  const [recipientSaving, setRecipientSaving] = useState(false);
  const recipientPrompted = useRef(false);
  const [method, setMethod] = useState<ShipMethod>("bts_pickup");
  const [pickup, setPickup] = useState<PickupSelection | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>("click");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errorFields, setErrorFields] = useState<ErrorField[]>([]);

  useEffect(() => {
    if (!availablePaymentMethods.length) return;
    if (!availablePaymentMethods.some((m) => m.id === paymentMethod)) {
      setPaymentMethod(availablePaymentMethods[0]!.id);
    }
  }, [availablePaymentMethods, paymentMethod]);

  const fail = (message: string, fields: ErrorField[] = []) => {
    setError(message);
    setErrorFields(fields);
    if (message.trim()) showToast(message, "error", 3200, `checkout:${message}`);
  };

  const clearErrors = () => {
    setError("");
    setErrorFields([]);
  };

  useEffect(() => {
    enqueueAnalytics({ type: "checkout_start", path: "/checkout" });
  }, []);

  // Ensure lazy cart mutations land before the user pays.
  useEffect(() => {
    void flushPending().then(() => refreshCart()).catch(() => undefined);
  }, [flushPending, refreshCart]);

  // Prefetch Yandex Maps JS + BTS branch directory before the user opens pickup.
  useEffect(() => {
    prefetchMapBranches();
    const key = yandexMapsApiKey.trim();
    if (key) prefetchYmaps(key, locale);
    try {
      router.prefetch("/checkout/pickup");
    } catch {
      /* ignore */
    }
  }, [locale, router, yandexMapsApiKey]);

  useEffect(() => {
    if (cartLoading || !user || pendingPaymentId || goingToSuccessRef.current) return;
    const available = cart.items.some((item) => !item.unavailable);
    if (!available) router.replace("/");
  }, [cartLoading, cart.items, pendingPaymentId, router, user]);

  // If the cart changes while waiting for payment, start a fresh checkout session.
  // Empty cart usually means payment already cleared lines — keep polling for success.
  useEffect(() => {
    if (!pendingPaymentId || paymentCartFingerprint.current === null) return;
    if (cartFingerprint === paymentCartFingerprint.current) return;
    if (!cartFingerprint) return;
    setPendingPaymentId(null);
    paymentCartFingerprint.current = null;
    idempotency.current =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `chk-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }, [cartFingerprint, pendingPaymentId]);

  useEffect(() => {
    const remembered = readCheckoutRecipient();
    if (remembered) {
      if (remembered.first_name) {
        setFirstName((current) => current || remembered.first_name);
        setDraftFirst((current) => current || remembered.first_name);
      }
      if (remembered.last_name) {
        setLastName((current) => current || remembered.last_name);
        setDraftLast((current) => current || remembered.last_name);
      }
      if (remembered.phone) {
        const nextPhone = formatUzPhone(remembered.phone);
        setPhone((current) => current || nextPhone);
        setDraftPhone((current) => current || nextPhone);
      }
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    const remembered = readCheckoutRecipient();
    const next = splitName(user.display_name || "");
    setFirstName((current) => current || remembered?.first_name || next.first);
    setLastName((current) => current || remembered?.last_name || next.last);
    setPhone((current) => current || formatUzPhone(remembered?.phone || user.phone || ""));
    setEmail((current) => current || contactEmailFromUser(user.email));
  }, [user]);

  useEffect(() => {
    const apply = () => {
      if (stripLocale(pathname) === "/checkout") {
        setPickup(readPickupSelection());
      }
    };
    apply();
    window.addEventListener("focus", apply);
    window.addEventListener("pageshow", apply);
    return () => {
      window.removeEventListener("focus", apply);
      window.removeEventListener("pageshow", apply);
    };
  }, [pathname]);

  const availableItems = useMemo(
    () => cart.items.filter((item) => !item.unavailable),
    [cart.items],
  );
  const itemCount = availableItems.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const subtotal = Number(cart.subtotal_usd || 0);
  const shipping = Number(cart.shipping_usd || 0);
  const total = subtotal + shipping;
  const shippingFree = shipping <= 0;
  const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
  const deliveryEta = useMemo(() => formatCheckoutEtaLabel(locale), [locale]);

  const pickupValue = pickup?.branch_name || t.pickupNotSelected;
  const pickupAddress = [
    pickup?.district_name,
    pickup?.branch_address,
  ]
    .filter(Boolean)
    .join(" · ");
  const recipientPhoneDisplay = phone.trim() ? formatUzPhone(phone) : "";

  const recipientDirty = useMemo(() => {
    return (
      draftFirst.trim() !== firstName.trim() ||
      draftLast.trim() !== lastName.trim() ||
      formatUzPhone(draftPhone) !== formatUzPhone(phone)
    );
  }, [draftFirst, draftLast, draftPhone, firstName, lastName, phone]);

  const recipientCanSave =
    !recipientSaving &&
    recipientDirty &&
    Boolean(draftFirst.trim()) &&
    isCompleteUzPhone(draftPhone);

  useEffect(() => {
    if (!user || authLoading || cartLoading || recipientPrompted.current) return;
    const remembered = readCheckoutRecipient();
    const nextFirst =
      firstName.trim() || remembered?.first_name || splitName(user.display_name || "").first;
    const nextLast =
      lastName.trim() || remembered?.last_name || splitName(user.display_name || "").last;
    const nextPhone = formatUzPhone(phone || remembered?.phone || user.phone || "");
    if (nextFirst && isCompleteUzPhone(nextPhone)) {
      recipientPrompted.current = true;
      if (!firstName.trim() && nextFirst) setFirstName(nextFirst);
      if (!lastName.trim() && nextLast) setLastName(nextLast);
      if (!isCompleteUzPhone(phone) && nextPhone) setPhone(nextPhone);
      return;
    }
    recipientPrompted.current = true;
    setDraftFirst(nextFirst);
    setDraftLast(nextLast);
    setDraftPhone(nextPhone);
    setRecipientOpen(true);
  }, [authLoading, cartLoading, firstName, lastName, phone, user]);

  const openRecipient = () => {
    if (recipientSaving) return;
    setDraftFirst(firstName);
    setDraftLast(lastName);
    setDraftPhone(phone);
    clearErrors();
    setRecipientOpen(true);
  };

  const openPickup = () => {
    prefetchMapBranches();
    const key = yandexMapsApiKey.trim();
    if (key) prefetchYmaps(key, locale);
    router.push("/checkout/pickup");
  };

  const saveRecipient = async () => {
    if (!recipientCanSave) return;
    if (!draftFirst.trim()) {
      fail(t.requiredField, ["firstName"]);
      return;
    }
    if (!isCompleteUzPhone(draftPhone)) {
      fail(t.checkoutContactRequired, ["phone"]);
      return;
    }
    setRecipientSaving(true);
    clearErrors();
    try {
      await withMinDelay(AUTH_BUSY_MIN_MS, async () => {
        const nextFirst = draftFirst.trim();
        const nextLast = draftLast.trim();
        const nextPhone = formatUzPhone(draftPhone);
        setFirstName(nextFirst);
        setLastName(nextLast);
        setPhone(nextPhone);
        saveCheckoutRecipient({
          first_name: nextFirst,
          last_name: nextLast,
          phone: nextPhone,
        });
      });
      setRecipientOpen(false);
    } finally {
      setRecipientSaving(false);
    }
  };

  const validateIdent = () => {
    if (!firstName.trim()) {
      fail(t.requiredField, ["firstName"]);
      openRecipient();
      return false;
    }
    if (!isCompleteUzPhone(phone)) {
      fail(t.checkoutContactRequired, ["phone"]);
      openRecipient();
      return false;
    }
    return true;
  };

  const validateDelivery = () => {
    if (method !== "bts_pickup") {
      fail(t.requiredField, ["method"]);
      return false;
    }
    if (!pickup?.branch_code || !pickup.city_code || !pickup.region_code) {
      fail(t.requiredField, ["branch"]);
      return false;
    }
    return true;
  };

  const shippingPayload = (): ShippingAddress => {
    const line1 = (pickup?.branch_address || pickup?.branch_name || "").trim();
    return {
      full_name: fullName,
      phone: phone.trim(),
      email: email.trim().toLowerCase(),
      country: "UZ",
      city: pickup?.city_name || "",
      line1,
      line2: "",
      delivery_method: "bts_pickup",
      region_code: pickup?.region_code || "",
      region_name: pickup?.region_name || "",
      city_code: pickup?.city_code || "",
      city_name: pickup?.city_name || "",
      district_code: pickup?.district_code || pickup?.city_code || "",
      district_name: pickup?.district_name || "",
      branch_code: pickup?.branch_code || "",
      branch_name: pickup?.branch_name || "",
      branch_address: pickup?.branch_address || "",
    };
  };

  const onPay = useCallback(async () => {
    if (busy) return;
    clearErrors();
    if (!validateIdent() || !validateDelivery()) return;

    setBusy(true);
    try {
      await flushPending();
      saveCheckoutRecipient({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: formatUzPhone(phone),
      });
      const session = await withMinDelay(AUTH_BUSY_MIN_MS, () =>
        startCheckoutPayment({
          idempotency_key: idempotency.current,
          currency,
          shipping: shippingPayload(),
          method: paymentMethod,
        }),
      );
      markQueryCacheStale("catalog:");
      markQueryCacheStale("orders:");
      if (session.already_paid && session.order_id) {
        goingToSuccessRef.current = true;
        const orderId = session.order_id;
        setPendingPaymentId(null);
        paymentCartFingerprint.current = null;
        router.push(`/orders/${orderId}/success`);
        void refreshCart().catch(() => {});
        return;
      }
      if (!session.payment_id) {
        throw new Error("Missing payment id");
      }
      paymentCartFingerprint.current = cartFingerprint;
      setPendingPaymentId(session.payment_id);
      if (!session.pay_url) {
        throw new Error("Missing pay URL");
      }
      openExternalPayUrl(session.pay_url);
      setBusy(false);
    } catch (err) {
      const code = err instanceof ClientApiError ? err.code : "";
      const fields = fieldsForCheckoutError(code);
      const message = checkoutMessage(err, t, t.checkoutError);
      fail(message, fields);
      setBusy(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    busy,
    cartFingerprint,
    currency,
    email,
    firstName,
    method,
    paymentMethod,
    pendingPaymentId,
    phone,
    pickup,
    flushPending,
    refreshCart,
    t,
  ]);

  useEffect(() => {
    if (!pendingPaymentId || busy) return;

    const checkPaid = async () => {
      try {
        const payment = await fetchPayment(pendingPaymentId);
        if (PAID_PAYMENT_STATUSES.has(payment.status) && payment.order_id) {
          goingToSuccessRef.current = true;
          const orderId = payment.order_id;
          setPendingPaymentId(null);
          paymentCartFingerprint.current = null;
          markQueryCacheStale("orders:");
          markQueryCacheStale("cart:");
          router.push(`/orders/${orderId}/success`);
          void refreshCart().catch(() => {});
        }
      } catch {
        /* keep waiting */
      }
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") void checkPaid();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    window.addEventListener("focus", onVisible);
    const timer = window.setInterval(() => {
      void checkPaid();
    }, 3000);

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onVisible);
      window.removeEventListener("focus", onVisible);
      window.clearInterval(timer);
    };
  }, [busy, pendingPaymentId, refreshCart, router]);
  const onPayClick = useCallback(() => {
    void onPay();
  }, [onPay]);

  useBottomCta({
    enabled: !authLoading && !cartLoading && (availableItems.length > 0 || Boolean(pendingPaymentId)),
    label: t.checkoutPlaceOrder,
    disabled: busy || availablePaymentMethods.length === 0,
    loading: busy,
    onClick: onPayClick,
    detail: t.amountDue,
    detailValue: formatUsd(total),
    stack: true,
  });

  if (authLoading || cartLoading) {
    return <CheckoutPageSkeleton />;
  }

  if (availableItems.length === 0 && !pendingPaymentId) return null;

  return (
    <>
      <main className="flex min-h-dvh flex-col bg-stone pt-[var(--header-h)]">
        <div className="px-4 py-5">
          <div className="mx-auto flex w-full max-w-[48rem] items-baseline justify-between gap-4">
            <h1 className="font-sans text-[15px] font-medium tracking-wide text-ink">
              {t.cartDeliveryCarrier}
            </h1>
            <LocalizedLink
              href="/cart"
              className="link-line shrink-0 pb-0.5 font-sans text-[10px] font-normal uppercase tracking-[0.22em] text-gold"
            >
              {t.modifySelection}
            </LocalizedLink>
          </div>
        </div>

        <section className="overflow-hidden rounded-card bg-cream">
          <div className="px-4 py-6">
            <div className="mx-auto w-full max-w-[48rem]">
              <h2 className="font-sans text-[15px] font-medium tracking-wide text-ink">
                {t.fulfillmentMethod}
              </h2>
              <div
                role="tablist"
                className="mt-4 grid grid-cols-2 gap-1.5 rounded-control bg-stone p-1"
              >
                <FulfillmentTab
                  label={t.fulfillmentPickup}
                  detail={t.shippingComplimentary}
                  active={method === "bts_pickup"}
                  onClick={() => setMethod("bts_pickup")}
                />
                <FulfillmentTab
                  label={t.fulfillmentCourier}
                  detail={t.checkoutSoon}
                  active={false}
                  disabled
                  onClick={() => undefined}
                />
              </div>

              {method === "bts_pickup" ? (
                <div className="mt-6 space-y-4">
                  <CheckoutDetailCard
                    icon={<MapPin weight="fill" size={20} />}
                    label={t.pickupPointBts}
                    value={pickupValue}
                    detail={pickupAddress || t.pickupHoldDays}
                    invalid={
                      errorFields.includes("region") ||
                      errorFields.includes("city") ||
                      errorFields.includes("branch")
                    }
                    footer={
                      <button
                        type="button"
                        className="mt-4 flex h-12 w-full items-center justify-center rounded-control bg-[color-mix(in_srgb,var(--stone)_62%,var(--ink)_16%)] font-sans text-[13px] font-semibold tracking-cta text-ink transition-colors hover:bg-[color-mix(in_srgb,var(--stone)_55%,var(--ink)_22%)]"
                        onClick={openPickup}
                      >
                        {pickup?.branch_code ? t.chooseAnotherPickup : t.choosePickup}
                      </button>
                    }
                  />
                  <CheckoutDetailCard
                    icon={<User weight="fill" size={20} />}
                    label={t.recipientLabel}
                    value={fullName || t.recipientAdd}
                    detail={recipientPhoneDisplay}
                    invalid={errorFields.includes("firstName") || errorFields.includes("phone")}
                    onClick={openRecipient}
                    showChevron
                  />
                </div>
              ) : null}

              {error &&
              (errorFields.includes("firstName") ||
                errorFields.includes("phone") ||
                errorFields.includes("region") ||
                errorFields.includes("city") ||
                errorFields.includes("branch") ||
                errorFields.includes("method")) ? (
                <p className="mt-4 font-sans text-[13px] font-normal tracking-wide text-[var(--danger)]">
                  {error}
                </p>
              ) : null}
            </div>
          </div>
        </section>

        <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

        <section className="overflow-hidden rounded-card bg-cream">
          <div className="px-4 py-6">
            <div className="mx-auto w-full max-w-[48rem]">
              <h2 className="font-sans text-[15px] font-medium tracking-wide text-ink">{deliveryEta}</h2>
              <div className="mt-5 flex gap-2 overflow-x-auto">
                {availableItems.map((item, index) => {
                  const src = mediaUrl(item.cover ?? undefined);
                  return (
                    <div
                      key={`${item.id}-${index}`}
                      className="relative aspect-[3/4] w-[3.75rem] shrink-0 overflow-hidden rounded-card bg-stone"
                    >
                      {src ? (
                        <Cover src={src} alt={item.name} sizes="60px" />
                      ) : (
                        <div className="h-full w-full bg-stone" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

        <section className="overflow-hidden rounded-card bg-cream">
          <div className="px-4 py-6">
            <div className="mx-auto w-full max-w-[48rem]">
              <h2 className="font-sans text-[15px] font-medium tracking-wide text-ink">
                {t.paymentMethodSection}
              </h2>
              <div className="mt-4 space-y-3">
                {availablePaymentMethods.map((row) => (
                  <PaymentMethodRow
                    key={row.id}
                    name="payment-method"
                    value={row.id}
                    label={t[row.labelKey] || row.id}
                    iconSrc={row.iconSrc}
                    checked={paymentMethod === row.id}
                    degraded={row.degraded}
                    onChange={(value) => setPaymentMethod(value as PaymentMethodId)}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

        <section className="flex flex-1 flex-col overflow-hidden rounded-t-card bg-cream pb-[var(--bottom-nav-h)]">
          <div className="px-6 py-12">
            <CartSummary
              itemCount={itemCount}
              subtotal={subtotal}
              shipping={shipping}
              shippingFree={shippingFree}
              total={total}
              totalLabel={t.amountDue}
            />
            <CheckoutLegalConsent t={t} />
            {error &&
            !errorFields.includes("firstName") &&
            !errorFields.includes("email") &&
            !errorFields.includes("phone") &&
            !errorFields.includes("region") &&
            !errorFields.includes("city") &&
            !errorFields.includes("branch") &&
            !errorFields.includes("method") ? (
              <p className="mt-6 font-sans text-[13px] font-normal tracking-wide text-[var(--danger)]">
                {error}
              </p>
            ) : null}
          </div>
        </section>
      </main>

      <ActionSheet
        open={recipientOpen}
        title={t.recipientLabel}
        onClose={() => {
          if (recipientSaving) return;
          setRecipientOpen(false);
        }}
        height="min(62dvh, var(--app-height, 100dvh))"
        maxHeight="min(78dvh, var(--app-height, 100dvh))"
        fill
      >
        <div className="space-y-8 pb-2">
          <div className="flex gap-6">
            <TextField
              id="chk-first"
              label={t.firstName}
              autoComplete="given-name"
              value={draftFirst}
              className="min-w-0 flex-1"
              invalid={errorFields.includes("firstName")}
              disabled={recipientSaving}
              onChange={(event) => {
                setDraftFirst(event.target.value);
                if (error || errorFields.length) clearErrors();
              }}
            />
            <TextField
              id="chk-last"
              label={t.lastName}
              autoComplete="family-name"
              value={draftLast}
              className="min-w-0 flex-1"
              disabled={recipientSaving}
              onChange={(event) => setDraftLast(event.target.value)}
            />
          </div>
          <div>
            <PhoneField
              id="chk-phone"
              label={t.phoneLabel}
              value={draftPhone}
              invalid={errorFields.includes("phone")}
              disabled={recipientSaving}
              onChange={(next) => {
                setDraftPhone(next);
                if (error || errorFields.length) clearErrors();
              }}
            />
            <p className="mt-3 font-sans text-[12px] font-normal leading-relaxed tracking-wide text-muted">
              {t.recipientPhoneHelp}
            </p>
          </div>
          {error &&
          (errorFields.includes("firstName") || errorFields.includes("phone")) ? (
            <p className="font-sans text-[13px] font-normal tracking-wide text-[var(--danger)]">{error}</p>
          ) : null}
          <Button
            type="button"
            className="w-full"
            disabled={!recipientCanSave}
            loading={recipientSaving}
            onClick={() => void saveRecipient()}
          >
            {t.recipientSave}
          </Button>
        </div>
      </ActionSheet>
    </>
  );
}

function CheckoutDetailCard({
  icon,
  label,
  value,
  detail,
  invalid,
  onClick,
  showChevron,
  footer,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  detail?: string;
  invalid?: boolean;
  onClick?: () => void;
  showChevron?: boolean;
  footer?: ReactNode;
}) {
  const body = (
    <span className="flex items-center gap-3">
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-stone text-ink">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-sans text-[11px] font-normal tracking-wide text-muted">{label}</span>
        <span
          className={cn(
            "mt-1 block truncate font-sans text-[13px] font-medium tracking-wide",
            invalid ? "text-[var(--danger)]" : "text-ink",
          )}
        >
          {value}
        </span>
        {detail ? (
          <span className="mt-1 block font-sans text-[12px] font-normal tracking-wide text-muted">
            {detail}
          </span>
        ) : null}
      </span>
      {showChevron ? <CaretRight weight="thin" size={16} className="shrink-0 text-ink" /> : null}
    </span>
  );

  return (
    <div>
      {onClick ? (
        <button type="button" className="w-full bg-transparent p-0 text-left text-ink" onClick={onClick}>
          {body}
        </button>
      ) : (
        body
      )}
      {footer}
    </div>
  );
}

function FulfillmentTab({
  label,
  detail,
  active,
  disabled,
  onClick,
}: {
  label: string;
  detail: string;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      disabled={disabled}
      className={cn(
        "flex flex-col items-center justify-center rounded-control px-2 py-2 text-center transition-colors",
        active ? "bg-cream text-ink" : "bg-transparent text-muted",
        disabled && "cursor-not-allowed opacity-40",
      )}
      onClick={onClick}
    >
      <span className="font-sans text-[13px] font-medium tracking-wide">{label}</span>
      <span className="font-sans text-[11px] font-normal tracking-wide text-muted">{detail}</span>
    </button>
  );
}
