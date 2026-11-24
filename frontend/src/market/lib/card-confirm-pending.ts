/** In-memory handoff: card confirm sheet → order success (receipt File cannot sit in sessionStorage). */

export const ORDER_PLACING_SUCCESS_ID = "placing";

export function isOrderPlacingSuccessId(id: string): boolean {
  return id.trim() === ORDER_PLACING_SUCCESS_ID;
}

type PendingCardConfirm = {
  paymentId: string;
  file: File;
};

let pending: PendingCardConfirm | null = null;

export function stashPendingCardConfirm(paymentId: string, file: File): void {
  pending = { paymentId: paymentId.trim(), file };
}

export function takePendingCardConfirm(): PendingCardConfirm | null {
  const value = pending;
  pending = null;
  return value;
}