/** Full-screen gate when CRM blocks the store customer mid-session. */

type Listener = () => void;

let blocked = false;
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((l) => l());
}

export function subscribeCustomerBlocked(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isCustomerBlocked(): boolean {
  return blocked;
}

export function markCustomerBlocked(): void {
  if (blocked) return;
  blocked = true;
  emit();
}

export function clearCustomerBlocked(): void {
  if (!blocked) return;
  blocked = false;
  emit();
}