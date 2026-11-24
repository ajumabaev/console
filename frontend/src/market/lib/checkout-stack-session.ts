/** Persists checkout hold + payment id across stack route unmounts (checkout → card → success). */

import type { CartItem } from "@/market/lib/cart";

const HOLD_KEY = "storebox:checkout-hold";
const PAYMENT_KEY = "storebox:checkout-payment-id";
const TTL_MS = 30 * 60 * 1000;

export type CheckoutHoldSnapshot = {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  shipping: number;
  total: number;
};

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function readTs(raw: string | null): number | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { saved_at?: number };
    const ts = Number(parsed.saved_at);
    return Number.isFinite(ts) ? ts : null;
  } catch {
    return null;
  }
}

function expired(ts: number | null): boolean {
  if (ts == null) return true;
  return Date.now() - ts > TTL_MS;
}

export function persistCheckoutHold(snapshot: CheckoutHoldSnapshot): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(
      HOLD_KEY,
      JSON.stringify({ saved_at: Date.now(), snapshot }),
    );
  } catch {
    /* quota */
  }
}

export function readCheckoutHold(): CheckoutHoldSnapshot | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(HOLD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      saved_at?: number;
      snapshot?: CheckoutHoldSnapshot;
    };
    if (expired(typeof parsed.saved_at === "number" ? parsed.saved_at : null)) {
      store.removeItem(HOLD_KEY);
      return null;
    }
    const snap = parsed.snapshot;
    if (!snap?.items?.length) return null;
    return snap;
  } catch {
    return null;
  }
}

export function persistCheckoutPaymentId(paymentId: string): void {
  const store = storage();
  if (!store || !paymentId.trim()) return;
  try {
    store.setItem(
      PAYMENT_KEY,
      JSON.stringify({ saved_at: Date.now(), payment_id: paymentId.trim() }),
    );
  } catch {
    /* ignore */
  }
}

export function readCheckoutPaymentId(): string | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(PAYMENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { saved_at?: number; payment_id?: string };
    if (expired(typeof parsed.saved_at === "number" ? parsed.saved_at : null)) {
      store.removeItem(PAYMENT_KEY);
      return null;
    }
    return (parsed.payment_id || "").trim() || null;
  } catch {
    return null;
  }
}

export function clearCheckoutStackSession(): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(HOLD_KEY);
    store.removeItem(PAYMENT_KEY);
  } catch {
    /* ignore */
  }
}