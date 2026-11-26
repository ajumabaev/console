"use client";

import { CaretRight, MapPin, User } from "@phosphor-icons/react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/market/components/auth/auth-provider";
import { useCart } from "@/market/components/cart/cart-provider";
import { CartSummary } from "@/market/components/cart/cart-summary";
import { PaymentMethodRow } from "@/market/components/checkout/payment-method-row";
import { ActionSheet } from "@/market/components/drawers/action-sheet";
import { ProductImage } from "@/market/components/media/product-image";
import { Button } from "@/market/components/ui/button";
import { PhoneField } from "@/market/components/ui/phone-field";
import { TextField } from "@/market/components/ui/text-field";
import { LocalizedLink, useLocalizedRouter } from "@/market/components/ui/localized-link";
import { CheckoutPageSkeleton } from "@/market/components/ui/skeleton";
import { enqueueAnalytics } from "@/market/lib/analytics";
import { ClientApiError } from "@/market/lib/api";
import { mediaUrl } from "@/market/lib/catalog";
import {
  fetchPayment,
  startCardCheckout,
  startCheckoutPayment,
  type ShippingAddress,
} from "@/market/lib/checkout";
import { COMMERCE_LOCKED_CLASS } from "@/market/lib/commerce-lock";
import { cn } from "@/market/lib/cn";
import { useBottomCta } from "@/market/lib/hooks/use-bottom-cta";
import { usePageHeaderTitle } from "@/market/lib/hooks/use-page-header-title";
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
import {
  formatDeliveryDetailsShort,
  readDeliveryAddress,
  type DeliveryAddressSelection,
} from "@/market/lib/delivery-selection";
import { readPickupSelection, type PickupSelection } from "@/market/lib/pickup-selection";
import { invalidateOrdersCaches } from "@/market/lib/account-local-state";
import { invalidateAfterCheckout } from "@/market/lib/cache-invalidation";
import { isCheckoutFlowLock, setCheckoutFlowLock } from "@/market/lib/checkout-flow";
import {
  persistCheckoutHold,
  persistCheckoutPaymentId,
  readCheckoutHold,
  readCheckoutPaymentId,
  type CheckoutHoldSnapshot,
} from "@/market/lib/checkout-stack-session";
import { writeQueryCache } from "@/market/lib/query-cache";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { useDisplayCurrency } from "@/market/lib/use-display-currency";
import { cartItemDisplayCover, type CartItem } from "@/market/lib/cart";
import { usePathname } from "next/navigation";

const PAID_PAYMENT_STATUSES = new Set(["succeeded", "paid", "success"]);
const PAYMENT_POLL_MAX_MS = 5 * 60 * 1000;

type ShipMethod = "pickup_point" | "courier";
type ErrorField =
  | "firstName"
  | "email"
  | "phone"
  | "region"
  | "city"
  | "branch"
  | "address"
  | "method";

const CHECKOUT_ERROR_KEYS: Record<string, string> = {
  NAME_REQUIRED: "requiredField",
  CONTACT_REQUIRED: "checkoutContactRequired",
  INVALID_EMAIL: "invalidEmail",
  INVALID_PHONE: "invalidPhone",
  BRANCH_REQUIRED: "requiredField",
  ADDRESS_REQUIRED: "requiredField",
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
    case "ADDRESS_REQUIRED":
      return ["address"];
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
  const { user, loading: authLoading, canShop } = useAuth();
  const { paymentMethods } = useSiteConfig();
  const checkoutPaymentMethods = useMemo(() => paymentMethods, [paymentMethods]);
  const availablePaymentMethods = useMemo(
    () => checkoutPaymentMethods.filter((m) => m.available),
    [checkoutPaymentMethods],
  );
  const {
    cart,
    loading: cartLoading,
    ready: cartReady,
    refresh: refreshCart,
    refreshAfterCheckout,
    flushPending,
  } = useCart();
  const { currency, formatPrice } = useDisplayCurrency();
  const router = useLocalizedRouter();
  const idempotency = useRef(
    typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `chk-${Date.now()}`,
  );
  const [pendingPaymentId, setPendingPaymentId] = useState<string | null>(null);
  /** Keep checkout chrome visible while navigating away after place/pay. */
  const [holdingCheckout, setHoldingCheckout] = useState(false);
  const [holdSnapshot, setHoldSnapshot] = useState<CheckoutHoldSnapshot | null>(null);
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
  const [method, setMethod] = useState<ShipMethod>("courier");
  const [pickup, setPickup] = useState<PickupSelection | null>(null);
  const [deliveryAddress, setDeliveryAddress] = useState<DeliveryAddressSelection | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>("card");
  const selectedMethodRow = useMemo(
    () => checkoutPaymentMethods.find((m) => m.id === paymentMethod),
    [checkoutPaymentMethods, paymentMethod],
  );
  const payViaInpay =
    (paymentMethod === "click" || paymentMethod === "payme") &&
    Boolean(selectedMethodRow?.available);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errorFields, setErrorFields] = useState<ErrorField[]>([]);

  useEffect(() => {
    if (!availablePaymentMethods.length) return;
    if (!availablePaymentMethods.some((m) => m.id === paymentMethod)) {
      const preferred =
        availablePaymentMethods.find((m) => m.id === "card") || availablePaymentMethods[0]!;
      setPaymentMethod(preferred.id);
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

  // Sync cart once on entry — no loading chrome (holdSnapshot covers pay flow).
  useEffect(() => {
    void flushPending().then(() => refreshCart()).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount once
  }, []);

  const holdCheckoutChrome =
    busy ||
    holdingCheckout ||
    Boolean(holdSnapshot) ||
    Boolean(pendingPaymentId) ||
    goingToSuccessRef.current;

  useEffect(() => {
    if (
      cartLoading ||
      !user ||
      pendingPaymentId ||
      goingToSuccessRef.current ||
      holdingCheckout ||
      holdSnapshot ||
      busy
    ) {
      return;
    }
    const available = cart.items.some((item) => !item.unavailable);
    if (isCheckoutFlowLock()) return;
    if (!available) router.replace("/");
  }, [
    busy,
    cartLoading,
    cart.items,
    holdSnapshot,
    holdingCheckout,
    pendingPaymentId,
    router,
    user,
  ]);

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

  // Hydrate recipient: remembered last input wins over Telegram profile defaults.
  useEffect(() => {
    const remembered = readCheckoutRecipient();
    const profile = splitName(user?.display_name || "");
    const nextFirst = remembered?.first_name || profile.first;
    const nextLast = remembered?.last_name || profile.last;
    const nextPhone = formatUzPhone(remembered?.phone || user?.phone || "");
    if (nextFirst) {
      setFirstName((current) => current || nextFirst);
      setDraftFirst((current) => current || nextFirst);
    }
    if (nextLast) {
      setLastName((current) => current || nextLast);
      setDraftLast((current) => current || nextLast);
    }
    if (nextPhone) {
      setPhone((current) => current || nextPhone);
      setDraftPhone((current) => current || nextPhone);
    }
    if (user) {
      setEmail((current) => current || contactEmailFromUser(user.email));
    }
  }, [user]);

  useEffect(() => {
    const apply = () => {
      if (stripLocale(pathname) === "/checkout") {
        setPickup(readPickupSelection());
        setDeliveryAddress(readDeliveryAddress());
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

  const liveAvailableItems = useMemo(
    () => cart.items.filter((item) => !item.unavailable),
    [cart.items],
  );

  const hasCheckoutLines =
    liveAvailableItems.length > 0 || (holdSnapshot?.items?.length ?? 0) > 0;

  const checkoutHeaderLoading =
    (authLoading || ((cartLoading || !cartReady) && !hasCheckoutLines)) && !holdCheckoutChrome;
  usePageHeaderTitle(t.checkoutPageTitle || t.checkout, { loading: checkoutHeaderLoading });

  const liveItemCount = liveAvailableItems.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0),
    0,
  );
  const liveSubtotal = Number(cart.subtotal ?? cart.subtotal_usd ?? 0);
  const liveShipping = Number(cart.shipping ?? cart.shipping_usd ?? 0);
  const liveTotal = liveSubtotal + liveShipping;

  const availableItems = holdSnapshot?.items ?? liveAvailableItems;
  const itemCount = holdSnapshot?.itemCount ?? liveItemCount;
  const subtotal = holdSnapshot?.subtotal ?? liveSubtotal;
  const shipping = holdSnapshot?.shipping ?? liveShipping;
  const total = holdSnapshot?.total ?? liveTotal;
  const shippingFree = shipping <= 0;
  const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
  const pickupValue = pickup?.branch_name || t.pickupNotSelected;
  const pickupAddress = [
    pickup?.district_name,
    pickup?.branch_address,
  ]
    .filter(Boolean)
    .join(" · ");
  const deliveryValue = deliveryAddress?.line1 || deliveryAddress?.label || t.deliveryAddressNotSelected;
  const deliveryDetail =
    formatDeliveryDetailsShort(deliveryAddress) || deliveryAddress?.city || "";
  const recipientPhoneDisplay = phone.trim() ? formatUzPhone(phone) : "";

  const freezeCheckoutUi = useCallback(() => {
    const snap: CheckoutHoldSnapshot = {
      items: liveAvailableItems,
      itemCount: liveItemCount,
      subtotal: liveSubtotal,
      shipping: liveShipping,
      total: liveTotal,
    };
    setHoldSnapshot(snap);
    persistCheckoutHold(snap);
  }, [liveAvailableItems, liveItemCount, liveShipping, liveSubtotal, liveTotal]);

  const beginHold = useCallback(() => {
    setCheckoutFlowLock(true);
    freezeCheckoutUi();
    setHoldingCheckout(true);
    goingToSuccessRef.current = true;
  }, [freezeCheckoutUi]);

  useLayoutEffect(() => {
    const saved = readCheckoutHold();
    if (saved) {
      setHoldSnapshot(saved);
    }
    if (isCheckoutFlowLock()) {
      setCheckoutFlowLock(true);
    }
  }, []);

  /** Back from card / external pay — keep lines, unlock pay CTA. */
  useEffect(() => {
  const resetPayChrome = () => {
    if (stripLocale(pathname) !== "/checkout") return;
    if (pendingPaymentId) return;
    setBusy(false);
    setHoldingCheckout(false);
    goingToSuccessRef.current = false;
    if (!readCheckoutPaymentId()) {
      setCheckoutFlowLock(false);
    }
  };
  resetPayChrome();
  window.addEventListener("pageshow", resetPayChrome);
  return () => window.removeEventListener("pageshow", resetPayChrome);
}, [pathname, pendingPaymentId]);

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
    const profile = splitName(user.display_name || "");
    const nextFirst = firstName.trim() || remembered?.first_name || profile.first;
    const nextLast = lastName.trim() || remembered?.last_name || profile.last;
    const nextPhone = formatUzPhone(phone || remembered?.phone || user.phone || "");
    // Already have a complete saved/profile recipient — don't force the sheet open.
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
    router.push("/checkout/pickup");
  };

  const openDelivery = () => {
    const hasMapPoint =
      Boolean(deliveryAddress?.line1?.trim()) && Number.isFinite(deliveryAddress?.lat);
    if (hasMapPoint) {
      router.push("/checkout/delivery/details");
      return;
    }
    router.push("/checkout/delivery");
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
    if (method === "courier") {
      if (!deliveryAddress?.line1 || !Number.isFinite(deliveryAddress.lat)) {
        fail(t.requiredField, ["address"]);
        return false;
      }
      return true;
    }
    if (method !== "pickup_point") {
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
    if (method === "courier") {
      const apt = (deliveryAddress?.apartment || "").trim();
      const ent = (deliveryAddress?.entrance || "").trim();
      const fl = (deliveryAddress?.floor || "").trim();
      const ic = (deliveryAddress?.intercom || "").trim();
      const line2 = [apt, ent, fl, ic].filter(Boolean).join(", ");
      return {
        full_name: fullName,
        phone: phone.trim(),
        email: email.trim().toLowerCase(),
        country: "UZ",
        city: deliveryAddress?.city || "",
        line1: deliveryAddress?.line1 || deliveryAddress?.label || "",
        line2,
        delivery_method: "courier",
        lat: deliveryAddress?.lat,
        lng: deliveryAddress?.lng,
        apartment: apt,
        entrance: ent,
        floor: fl,
        intercom_code: ic,
        courier_comment: (deliveryAddress?.courier_comment || "").trim(),
      };
    }
    const line1 = (pickup?.branch_address || pickup?.branch_name || "").trim();
    return {
      full_name: fullName,
      phone: phone.trim(),
      email: email.trim().toLowerCase(),
      country: "UZ",
      city: pickup?.city_name || "",
      line1,
      line2: "",
      delivery_method: "pickup_point",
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
    if (busy || holdingCheckout) return;
    if (!canShop) {
      fail(t.customerFrozen);
      return;
    }
    clearErrors();
    if (!validateIdent() || !validateDelivery()) return;

    // Lock checkout UI before cart flush / API — stay on screen until payment route.
    beginHold();
    setBusy(true);
    try {
      await flushPending();
      saveCheckoutRecipient({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: formatUzPhone(phone),
      });

      const payByCard =
        paymentMethod === "card" &&
        availablePaymentMethods.some((method) => method.id === "card");

      if (payByCard) {
        const session = await startCardCheckout({
          idempotency_key: idempotency.current,
          currency,
          shipping: shippingPayload(),
        });
        const paymentId = session.payment_id || session.id;
        if (session.already_paid && session.order_id) {
          router.push(`/orders/${session.order_id}/success`);
          void refreshAfterCheckout();
          return;
        }
        if (!paymentId) throw new Error("Missing payment id");
        persistCheckoutPaymentId(paymentId);
        router.replace(`/checkout/card?payment=${encodeURIComponent(paymentId)}`);
        return;
      }

      if (!payViaInpay) {
        fail(t.checkoutError);
        setBusy(false);
        return;
      }

      const session = await startCheckoutPayment({
        idempotency_key: idempotency.current,
        currency,
        shipping: shippingPayload(),
        method: paymentMethod,
      });
      if (session.already_paid && session.order_id) {
        const orderId = session.order_id;
        setPendingPaymentId(null);
        paymentCartFingerprint.current = null;
        invalidateAfterCheckout();
        invalidateOrdersCaches();
        router.push(`/orders/${orderId}/success`);
        void refreshAfterCheckout();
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
      queueMicrotask(() => {
        invalidateAfterCheckout();
        invalidateOrdersCaches();
      });
      return;
    } catch (err) {
      goingToSuccessRef.current = false;
      setHoldingCheckout(false);
      setHoldSnapshot(null);
      const code = err instanceof ClientApiError ? err.code : "";
      const fields = fieldsForCheckoutError(code);
      const message = checkoutMessage(err, t, t.checkoutError);
      fail(message, fields);
      setBusy(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    beginHold,
    busy,
    cartFingerprint,
    currency,
    deliveryAddress,
    email,
    firstName,
    freezeCheckoutUi,
    holdingCheckout,
    method,
    paymentMethod,
    payViaInpay,
    canShop,
    pendingPaymentId,
    phone,
    pickup,
    flushPending,
    refreshAfterCheckout,
    refreshCart,
    t,
  ]);

  useEffect(() => {
    if (!pendingPaymentId || busy) return;

    const startedAt = Date.now();
    let timedOut = false;

    const checkPaid = async () => {
      if (timedOut) return;
      if (Date.now() - startedAt > PAYMENT_POLL_MAX_MS) {
        timedOut = true;
        setPendingPaymentId(null);
        paymentCartFingerprint.current = null;
        fail(t.checkoutError || "Payment timed out. Check your orders or try again.", []);
        return;
      }
      try {
        const payment = await fetchPayment(pendingPaymentId);
        if (PAID_PAYMENT_STATUSES.has(payment.status) && payment.order_id) {
          if (!holdingCheckout) beginHold();
          const orderId = payment.order_id;
          setPendingPaymentId(null);
          paymentCartFingerprint.current = null;
          invalidateAfterCheckout();
          invalidateOrdersCaches();
          router.push(`/orders/${orderId}/success`);
          void refreshAfterCheckout();
        }
      } catch {
        /* transient network — keep polling until timeout */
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
  }, [beginHold, busy, holdingCheckout, pendingPaymentId, refreshAfterCheckout, router, t.checkoutError]);
  const onPayClick = useCallback(() => {
    void onPay();
  }, [onPay]);

  useBottomCta({
    enabled:
      !authLoading &&
      !cartLoading &&
      (availableItems.length > 0 ||
        Boolean(pendingPaymentId) ||
        holdingCheckout ||
        Boolean(holdSnapshot)),
    label: t.checkoutPlaceOrder,
    disabled: busy || holdingCheckout || !canShop,
    loading: busy || holdingCheckout,
    onClick: onPayClick,
    detail: t.amountDue,
    detailValue: formatPrice(total, currency),
    stack: true,
  });

  if ((authLoading || ((cartLoading || !cartReady) && !hasCheckoutLines)) && !holdCheckoutChrome) {
    return <CheckoutPageSkeleton />;
  }

  // Keep recipient / delivery UI mounted through place-order → success navigation.
  if (
    availableItems.length === 0 &&
    !pendingPaymentId &&
    !holdingCheckout &&
    !holdSnapshot &&
    !busy
  ) {
    if (cartLoading || !cartReady) {
      return <CheckoutPageSkeleton />;
    }
    return <CheckoutPageSkeleton />;
  }

  return (
    <>
      <main className="flex min-h-dvh flex-col bg-stone">
        <section className="overflow-hidden rounded-b-card bg-cream">
          <div className="px-4 py-6">
            <div className="mx-auto w-full max-w-[48rem]">
              <h2 className="font-sans text-[15px] font-medium tracking-wide text-ink">
                {t.fulfillmentMethod}
              </h2>
              <div
                role="tablist"
                className="mt-4 grid grid-cols-2 gap-1.5 rounded-full bg-stone p-1"
              >
                <FulfillmentTab
                  label={t.fulfillmentCourier}
                  detail={t.shippingComplimentary}
                  active={method === "courier"}
                  onClick={() => setMethod("courier")}
                />
                <FulfillmentTab
                  label={t.fulfillmentPickup}
                  detail={t.checkoutSoon}
                  active={false}
                  disabled
                  onClick={() => undefined}
                />
              </div>

              {method === "courier" ? (
                <div className="mt-6 space-y-4">
                  <CheckoutDetailCard
                    icon={<MapPin weight="fill" size={20} />}
                    label={t.deliveryAddressLabel}
                    value={deliveryValue}
                    detail={deliveryDetail || undefined}
                    invalid={errorFields.includes("address")}
                    footer={
                      <button
                        type="button"
                        className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--stone)_62%,var(--ink)_16%)] font-sans text-[13px] font-semibold tracking-cta text-ink transition-colors hover:bg-[color-mix(in_srgb,var(--stone)_55%,var(--ink)_22%)]"
                        onClick={openDelivery}
                      >
                        {deliveryAddress?.line1
                          ? t.chooseAnotherDeliveryAddress
                          : t.chooseDeliveryAddress}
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

              {method === "pickup_point" ? (
                <div className="mt-6 space-y-4">
                  <CheckoutDetailCard
                    icon={<MapPin weight="fill" size={20} />}
                    label={t.pickupPointLabel}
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
                        className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--stone)_62%,var(--ink)_16%)] font-sans text-[13px] font-semibold tracking-cta text-ink transition-colors hover:bg-[color-mix(in_srgb,var(--stone)_55%,var(--ink)_22%)]"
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
                errorFields.includes("address") ||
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
              <h2 className="font-sans text-[15px] font-medium tracking-wide text-ink">
                {t.checkoutSelectedProducts}
              </h2>
              <div className="mt-5 flex gap-2 overflow-x-auto">
                {availableItems.map((item, index) => {
                  const cover = cartItemDisplayCover(item);
                  return (
                    <ProductImage
                      key={`${item.id}-${index}`}
                      cover={cover ?? undefined}
                      alt={item.name}
                      preset="cart"
                      sizes="60px"
                      priority
                      className="w-[3.75rem] shrink-0 rounded-card"
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <>
          <div className="h-2.5 shrink-0 bg-stone" aria-hidden />
          <section className="overflow-hidden rounded-card bg-cream">
            <div className="px-4 py-6">
              <div className="mx-auto w-full max-w-[48rem]">
                <h2 className="font-sans text-[15px] font-medium tracking-wide text-ink">
                  {t.paymentMethodSection}
                </h2>
                <div
                  className={cn(
                    "mt-4 space-y-3",
                    !canShop && COMMERCE_LOCKED_CLASS,
                  )}
                >
                  {checkoutPaymentMethods.map((row) => (
                    <PaymentMethodRow
                      key={row.id}
                      name="payment-method"
                      value={row.id}
                      label={t[row.labelKey] || row.id}
                      iconSrc={row.iconSrc}
                      iconSrcs={row.iconSrcs}
                      iconPhosphor={row.iconPhosphor}
                      checked={paymentMethod === row.id}
                      degraded={row.degraded}
                      disabled={
                        !row.available || row.id === "click" || row.id === "payme"
                      }
                      onChange={(value) => setPaymentMethod(value as PaymentMethodId)}
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>
        </>

        <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

        <section className="flex flex-1 flex-col overflow-hidden rounded-t-card bg-cream">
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
        footer={
          <Button
            type="button"
            className="w-full"
            disabled={!recipientCanSave}
            loading={recipientSaving}
            onClick={() => void saveRecipient()}
          >
            {t.recipientSave}
          </Button>
        }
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
        "flex flex-col items-center justify-center rounded-full px-2 py-2 text-center transition-colors",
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
