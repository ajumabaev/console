"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";

import { customerAccessCanShop, subscribeCustomerAccess } from "@/market/lib/customer-access-store";
import { showToast } from "@/market/lib/toast-store";
import { ClientApiError } from "@/market/lib/api";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { dictionaries } from "@/market/lib/i18n";

import { apiFetch } from "@/market/lib/api";
import { getActiveAccountId, subscribeAccountScope } from "@/market/lib/account-local-state";
import {
  applyCartItemQuantity,
  applyOptimisticAdd,
  cartCount,
  EMPTY_CART,
  clearCartCache,
  readCartCache,
  writeCartCache,
  type CartPayload,
} from "@/market/lib/cart";
import { normalizeCartPayload } from "@/market/lib/money";
import { invalidateCatalogCache } from "@/market/lib/cache-invalidation";
import { isCheckoutFlowLock } from "@/market/lib/checkout-flow";
import { stripLocale } from "@/market/lib/i18n/locale";
import type { MediaPayload } from "@/market/lib/catalog";

/** Idle before syncing coalesced intents to the backend. */
const SYNC_IDLE_MS = 700;

type AddMeta = {
  productSlug?: string;
  sku?: string;
  name?: string;
  unitPrice?: string;
  unitPriceUsd?: string;
  cover?: MediaPayload | null;
  categoryName?: string;
};

type CartContextValue = {
  cart: CartPayload;
  count: number;
  loading: boolean;
  /** True after first client hydrate of cache. */
  ready: boolean;
  /** True after at least one server cart sync for the current account. */
  synced: boolean;
  /** Item ids currently mid-flight to the API (rare — UI stays free during debounce). */
  pendingItemIds: ReadonlySet<number>;
  refresh: () => Promise<void>;
  /** After placed/paid order — drop pending overlays and trust server cart (often empty). */
  refreshAfterCheckout: () => Promise<void>;
  /** Push optimistic cart → server now (checkout / leave). */
  flushPending: () => Promise<void>;
  addItem: (
    variantId: number,
    quantity: number,
    currency: string,
    meta?: AddMeta,
  ) => Promise<CartPayload>;
  setQuantity: (itemId: number, quantity: number) => Promise<CartPayload>;
};

const CartContext = createContext<CartContextValue | null>(null);

/** Re-apply in-flight qty intents so a slow response can't resurrect deleted lines. */
function withPendingQuantities(
  cart: CartPayload,
  desires: Map<number, number>,
): CartPayload {
  let next = cart;
  for (const [id, qty] of desires) {
    next = applyCartItemQuantity(next, id, qty);
  }
  return next;
}

type PendingAddState = {
  variantId: number;
  quantity: number;
  currency: string;
  meta?: AddMeta;
  tempItemId: number;
};

/**
 * Keep optimistic pending-adds visible across mid-flight server commits
 * (e.g. delete response must not wipe a re-add that hasn't POSTed yet).
 */
function withPendingOverlays(
  cart: CartPayload,
  desires: Map<number, number>,
  adds: Map<number, PendingAddState>,
): CartPayload {
  let next = withPendingQuantities(cart, desires);
  for (const add of adds.values()) {
    const exists = next.items.some(
      (row) => row.id === add.tempItemId || row.variant_id === add.variantId,
    );
    if (exists) continue;
    const qty = Math.max(1, desires.get(add.tempItemId) ?? add.quantity);
    next = applyOptimisticAdd(next, {
      tempId: add.tempItemId,
      variantId: add.variantId,
      quantity: qty,
      currency: add.currency,
      name: add.meta?.name || `Item ${add.variantId}`,
      productSlug: add.meta?.productSlug || "",
      sku: add.meta?.sku || "",
      unitPrice: add.meta?.unitPrice || add.meta?.unitPriceUsd || "0",
      cover: add.meta?.cover,
      categoryName: add.meta?.categoryName,
    });
  }
  return next;
}

/**
 * User-bound cart (Telegram gate always authenticates).
 *
 * UI is always optimistic; network sync is coalesced and deferred until idle,
 * navigation, tab hide, or an explicit flush (checkout).
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { locale } = useClientLocale();
  const canShop = useSyncExternalStore(
    subscribeCustomerAccess,
    customerAccessCanShop,
    () => true,
  );
  const refuseFrozenShop = useCallback(() => {
    if (canShop) return false;
    showToast(dictionaries[locale].customerFrozen, "error", 4000);
    return true;
  }, [canShop, locale]);
  const [cart, setCartState] = useState<CartPayload>(() => {
    if (typeof window === "undefined") return EMPTY_CART;
    return readCartCache() ?? EMPTY_CART;
  });
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [synced, setSynced] = useState(() => {
    if (typeof window === "undefined") return false;
    const cached = readCartCache();
    return Boolean(cached && cached.items.length > 0);
  });
  const [pendingItemIds, setPendingItemIds] = useState<ReadonlySet<number>>(() => new Set());
  const cartRef = useRef(cart);
  const qtyDesired = useRef(new Map<number, number>());
  const pendingAdds = useRef(new Map<number, PendingAddState>());
  const tempIdSeq = useRef(-1);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushingRef = useRef(false);
  const flushPromiseRef = useRef<Promise<void> | null>(null);
  const pathFlushSkip = useRef(true);
  const prevPathRef = useRef("");
  const accountScopeRef = useRef<string | null | undefined>(undefined);
  const cartLoadedOnce = useRef(false);

  cartRef.current = cart;

  const commitCart = useCallback((next: CartPayload) => {
    const normalized = normalizeCartPayload(next);
    cartRef.current = normalized;
    setCartState(normalized);
    writeCartCache(normalized);
  }, []);

  const patchCart = useCallback((recipe: (prev: CartPayload) => CartPayload) => {
    setCartState((prev) => {
      const next = recipe(prev);
      cartRef.current = next;
      writeCartCache(next);
      return next;
    });
  }, []);

  const clearIdleTimer = useCallback(() => {
    if (idleTimer.current != null) {
      clearTimeout(idleTimer.current);
      idleTimer.current = null;
    }
  }, []);

  const hasPendingWork = useCallback(
    () => qtyDesired.current.size > 0 || pendingAdds.current.size > 0,
    [],
  );

  const commitFromServer = useCallback(
    (next: CartPayload) => {
      commitCart(withPendingOverlays(next, qtyDesired.current, pendingAdds.current));
    },
    [commitCart],
  );

  const runFlush = useCallback(async () => {
    clearIdleTimer();

    // 1) Quantity / delete intents FIRST.
    // Delete-then-readd must remove the server line before POSTing again; otherwise
    // POST increments the old line and a trailing PATCH 0 wipes the re-add.
    while (qtyDesired.current.size > 0) {
      const snapshot = [...qtyDesired.current.entries()];
      let progressed = false;

      for (const [itemId, quantity] of snapshot) {
        if (qtyDesired.current.get(itemId) !== quantity) continue;
        // Still a temp id waiting on an add — skip until add flush recreates work.
        if (itemId < 0) continue;

        setPendingItemIds((prev) => new Set(prev).add(itemId));
        try {
          const next = await apiFetch<CartPayload>(`/cart/items/${itemId}`, {
            method: "PATCH",
            body: JSON.stringify({ quantity }),
          });
          if (qtyDesired.current.get(itemId) === quantity) {
            qtyDesired.current.delete(itemId);
          }
          commitFromServer(next);
          progressed = true;
        } catch {
          qtyDesired.current.delete(itemId);
          try {
            const fresh = await apiFetch<CartPayload>("/cart");
            commitFromServer(fresh);
          } catch {
            /* keep optimistic */
          }
          progressed = true;
        } finally {
          setPendingItemIds((prev) => {
            if (!prev.has(itemId)) return prev;
            const n = new Set(prev);
            n.delete(itemId);
            return n;
          });
        }
      }

      // Only temp ids left — wait for adds below or drop orphans.
      if (!progressed) {
        for (const [id] of qtyDesired.current) {
          if (id < 0 && !pendingAdds.current.size) qtyDesired.current.delete(id);
        }
        break;
      }
    }

    // 2) Coalesced adds (temp lines → server). Cancelled adds never reach here.
    while (pendingAdds.current.size > 0) {
      const batch = [...pendingAdds.current.values()];
      pendingAdds.current.clear();

      for (const add of batch) {
        // User may have deleted the temp line after we snapped the batch.
        const stillInCart = cartRef.current.items.some((row) => row.id === add.tempItemId);
        if (!stillInCart) continue;

        const quantity = Math.max(
          1,
          qtyDesired.current.get(add.tempItemId) ?? add.quantity,
        );
        qtyDesired.current.delete(add.tempItemId);

        setPendingItemIds((prev) => new Set(prev).add(add.tempItemId));
        try {
          const next = await apiFetch<CartPayload>("/cart/items", {
            method: "POST",
            body: JSON.stringify({
              variant_id: add.variantId,
              quantity,
              currency: add.currency,
              ...(add.meta?.productSlug ? { product_slug: add.meta.productSlug } : {}),
              ...(add.meta?.sku ? { sku: add.meta.sku } : {}),
              ...(add.meta?.name ? { name: add.meta.name } : {}),
            }),
          });
          const serverLine = next.items.find((row) => row.variant_id === add.variantId);
          const desiredAfter = qtyDesired.current.get(add.tempItemId);
          qtyDesired.current.delete(add.tempItemId);
          if (
            serverLine &&
            desiredAfter !== undefined &&
            desiredAfter !== serverLine.quantity
          ) {
            qtyDesired.current.set(serverLine.id, desiredAfter);
          }
          commitFromServer(next);
          invalidateCatalogCache();
        } catch {
          // Re-queue failed add so a later flush / refresh can recover UI from server.
          pendingAdds.current.set(add.variantId, { ...add, quantity });
          try {
            const fresh = await apiFetch<CartPayload>("/cart");
            commitFromServer(fresh);
          } catch {
            /* keep optimistic */
          }
          throw new Error("cart_add_failed");
        } finally {
          setPendingItemIds((prev) => {
            if (!prev.has(add.tempItemId)) return prev;
            const n = new Set(prev);
            n.delete(add.tempItemId);
            return n;
          });
        }
      }
    }
  }, [clearIdleTimer, commitFromServer]);

  const flushPending = useCallback((): Promise<void> => {
    if (flushPromiseRef.current) return flushPromiseRef.current;
    if (!hasPendingWork() && !flushingRef.current) return Promise.resolve();

    flushingRef.current = true;
    const done = (async () => {
      try {
        // Loop until idle — user may keep tapping during flush.
        for (let i = 0; i < 8; i += 1) {
          if (!hasPendingWork()) break;
          await runFlush();
        }
      } finally {
        flushingRef.current = false;
        flushPromiseRef.current = null;
        if (hasPendingWork()) {
          // Reschedule leftover intents from mid-flush taps.
          idleTimer.current = setTimeout(() => {
            idleTimer.current = null;
            void flushPending();
          }, SYNC_IDLE_MS);
        }
      }
    })();
    flushPromiseRef.current = done;
    return done;
  }, [hasPendingWork, runFlush]);

  const scheduleFlush = useCallback(() => {
    clearIdleTimer();
    idleTimer.current = setTimeout(() => {
      idleTimer.current = null;
      void flushPending();
    }, SYNC_IDLE_MS);
  }, [clearIdleTimer, flushPending]);

  useLayoutEffect(() => {
    const cached = readCartCache();
    if (cached) {
      cartRef.current = cached;
      setCartState(cached);
    }
    setReady(true);
  }, []);

  const refresh = useCallback(async () => {
    await flushPending();
    const next = await apiFetch<CartPayload>("/cart");
    commitCart(withPendingOverlays(next, qtyDesired.current, pendingAdds.current));
  }, [commitCart, flushPending]);

  const discardPendingSync = useCallback(() => {
    clearIdleTimer();
    qtyDesired.current.clear();
    pendingAdds.current.clear();
    setPendingItemIds(new Set());
  }, [clearIdleTimer]);

  const refreshAfterCheckout = useCallback(async () => {
    discardPendingSync();
    try {
      const next = await apiFetch<CartPayload>("/cart");
      commitCart(normalizeCartPayload(next));
    } catch {
      commitCart(EMPTY_CART);
      clearCartCache();
    }
  }, [commitCart, discardPendingSync]);

  // Cookie + Telegram-bound cart — always fetch. Only drop in-flight intents on account switch.
  useEffect(() => {
    let active = true;

    const loadForAccount = async (accountId: string | null) => {
      const prev = accountScopeRef.current;
      accountScopeRef.current = accountId;
      const switched = prev !== undefined && prev !== accountId;
      const loggedIn = switched && prev == null && accountId != null;
      const swappedOrOut =
        switched && ((prev != null && accountId != null && prev !== accountId) || accountId == null);

      if (swappedOrOut) {
        qtyDesired.current.clear();
        pendingAdds.current.clear();
        clearIdleTimer();
        setSynced(false);
      }

      const cached = readCartCache();
      if (cached && active) {
        cartRef.current = cached;
        setCartState(cached);
      }
      const hardLoad = swappedOrOut || !cartLoadedOnce.current;
      const barePath = stripLocale(pathname || "/");
      const onCartRoute = barePath === "/cart";
      if (active && hardLoad && !cached) {
        setLoading(true);
      } else if (active && ((hardLoad && cached) || (onCartRoute && cached))) {
        // Stale-while-revalidate on cart tab — never blank the list for a refetch.
        setLoading(false);
      } else if (active && !hardLoad) {
        setLoading(false);
      }
      try {
        // Flush guest intents before binding to Telegram account (server merges cookie → user cart).
        if ((loggedIn || !switched) && hasPendingWork()) {
          await flushPending();
        }
        const next = await apiFetch<CartPayload>("/cart");
        if (active) {
          commitCart(withPendingOverlays(next, qtyDesired.current, pendingAdds.current));
        }
      } catch {
        if (active && !hasPendingWork()) commitCart(EMPTY_CART);
      } finally {
        if (active) {
          setLoading(false);
          cartLoadedOnce.current = true;
          setSynced(true);
        }
      }
    };

    void loadForAccount(getActiveAccountId());
    const unsub = subscribeAccountScope((accountId) => {
      void loadForAccount(accountId);
    });

    return () => {
      active = false;
      unsub();
    };
  }, [clearIdleTimer, commitCart, flushPending, hasPendingWork]);

  // Flush on route change (skip first paint), tab hide, and page teardown.
  useEffect(() => {
    const bare = stripLocale(pathname || "/");
    const prev = prevPathRef.current;
    prevPathRef.current = bare;
    if (pathFlushSkip.current) {
      pathFlushSkip.current = false;
      return;
    }
    if (isCheckoutFlowLock()) return;
    if (prev.startsWith("/checkout") && bare.startsWith("/checkout")) return;
    void flushPending();
  }, [pathname, flushPending]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void flushPending();
    };
    const onPageHide = () => {
      void flushPending();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
      clearIdleTimer();
      void flushPending();
    };
  }, [clearIdleTimer, flushPending]);

  const addItem = useCallback(
    async (
      variantId: number,
      quantity: number,
      currency: string,
      meta?: AddMeta,
    ) => {
      if (refuseFrozenShop()) throw new Error("customer_frozen");
      const addQty = Math.max(1, Math.floor(quantity) || 1);
      const existing = cartRef.current.items.find((row) => row.variant_id === variantId);

      // Already in bag — "Place in cart" must not bump qty (use stepper instead).
      // Double touch+click used to land here and produce quantity 2.
      if (existing) {
        scheduleFlush();
        return cartRef.current;
      }

      const pending = pendingAdds.current.get(variantId);
      if (pending) {
        // Re-show optimistic line if a mid-flight server commit wiped it
        // (e.g. delete-then-readd / failed POST re-queue).
        const visible = cartRef.current.items.some(
          (row) => row.id === pending.tempItemId || row.variant_id === variantId,
        );
        if (!visible) {
          patchCart((prev) =>
            applyOptimisticAdd(prev, {
              tempId: pending.tempItemId,
              variantId,
              quantity: Math.max(1, pending.quantity),
              currency: pending.currency || currency,
              name: pending.meta?.name || meta?.name || `Item ${variantId}`,
              productSlug: pending.meta?.productSlug || meta?.productSlug || "",
              sku: pending.meta?.sku || meta?.sku || "",
              unitPrice: pending.meta?.unitPrice || meta?.unitPrice || pending.meta?.unitPriceUsd || meta?.unitPriceUsd || "0",
              cover: pending.meta?.cover ?? meta?.cover,
              categoryName: pending.meta?.categoryName ?? meta?.categoryName,
            }),
          );
        }
        scheduleFlush();
        return cartRef.current;
      }

      const tempItemId = tempIdSeq.current;
      tempIdSeq.current -= 1;
      pendingAdds.current.set(variantId, {
        variantId,
        quantity: addQty,
        currency,
        meta,
        tempItemId,
      });
      patchCart((prev) =>
        applyOptimisticAdd(prev, {
          tempId: tempItemId,
          variantId,
          quantity: addQty,
          currency,
          name: meta?.name || `Item ${variantId}`,
          productSlug: meta?.productSlug || "",
          sku: meta?.sku || "",
          unitPrice: meta?.unitPrice || meta?.unitPriceUsd || "0",
          cover: meta?.cover,
          categoryName: meta?.categoryName,
        }),
      );
      scheduleFlush();
      return cartRef.current;
    },
    [patchCart, refuseFrozenShop, scheduleFlush],
  );

  const setQuantity = useCallback(
    async (itemId: number, quantity: number) => {
      if (refuseFrozenShop()) throw new Error("customer_frozen");
      const qty = Math.floor(quantity);
      const line = cartRef.current.items.find((row) => row.id === itemId);
      const variantId = line?.variant_id;

      // Cancel a not-yet-synced add entirely — zero network.
      if (itemId < 0 && variantId != null && pendingAdds.current.has(variantId)) {
        if (qty <= 0) {
          pendingAdds.current.delete(variantId);
          qtyDesired.current.delete(itemId);
          patchCart((prev) => applyCartItemQuantity(prev, itemId, 0));
          if (!hasPendingWork()) clearIdleTimer();
          return cartRef.current;
        }
        const pending = pendingAdds.current.get(variantId)!;
        pending.quantity = qty;
        patchCart((prev) => applyCartItemQuantity(prev, itemId, qty));
        scheduleFlush();
        return cartRef.current;
      }

      patchCart((prev) => applyCartItemQuantity(prev, itemId, qty));
      qtyDesired.current.set(itemId, qty);
      scheduleFlush();
      return cartRef.current;
    },
    [clearIdleTimer, hasPendingWork, patchCart, refuseFrozenShop, scheduleFlush],
  );

  const value = useMemo(
    () => ({
      cart,
      count: cartCount(cart),
      loading,
      ready,
      synced,
      pendingItemIds,
      refresh,
      refreshAfterCheckout,
      flushPending,
      addItem,
      setQuantity,
    }),
    [
      addItem,
      cart,
      flushPending,
      loading,
      pendingItemIds,
      ready,
      synced,
      refresh,
      refreshAfterCheckout,
      setQuantity,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
