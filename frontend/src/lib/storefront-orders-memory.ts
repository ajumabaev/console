const MEMORY_PREFIX = "storebox:orders-memory:v1:";

export type StorefrontOrdersMemory = {
  phone: string;
  last_order_number: string | null;
};

function storageKey(slug: string): string {
  return `${MEMORY_PREFIX}${slug.trim().toLowerCase()}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function readOrdersMemory(slug: string): StorefrontOrdersMemory | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey(slug));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    const phone = typeof parsed.phone === "string" ? parsed.phone.trim() : "";
    if (!phone) return null;
    const last =
      typeof parsed.last_order_number === "string" && parsed.last_order_number.trim()
        ? parsed.last_order_number.trim()
        : null;
    return { phone, last_order_number: last };
  } catch {
    return null;
  }
}

export function writeOrdersMemory(
  slug: string,
  memory: StorefrontOrdersMemory,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      storageKey(slug),
      JSON.stringify({
        phone: memory.phone.trim(),
        last_order_number: memory.last_order_number,
      }),
    );
  } catch {
    // ignore
  }
}

export function rememberPlacedOrder(
  slug: string,
  phone: string,
  orderNumber: string,
): void {
  writeOrdersMemory(slug, {
    phone: phone.trim(),
    last_order_number: orderNumber.trim() || null,
  });
}
