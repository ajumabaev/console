/** Browse-only flag when CRM froze the store customer (CartProvider sits above AuthProvider). */

type Listener = () => void;

let canShop = true;
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((l) => l());
}

export function subscribeCustomerAccess(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function customerAccessCanShop(): boolean {
  return canShop;
}

export function setCustomerAccessCanShop(next: boolean): void {
  if (canShop === next) return;
  canShop = next;
  emit();
}