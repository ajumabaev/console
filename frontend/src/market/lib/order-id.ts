/** Shared order-id checks — safe for client + server (no next/headers). */

/** UUID, numeric pk, or public ref `12394930-0015`. */
const ORDER_ID_RE =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[1-9]\d{0,17}|\d{4,}-\d{1,8})$/i;

export function isValidOrderId(value: string): boolean {
  return ORDER_ID_RE.test(value.trim());
}
