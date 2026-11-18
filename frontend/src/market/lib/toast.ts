/** Preset toast message ids → i18n dictionary keys. */
export type ToastMessageId = "addedToBag" | "pickupUnavailable";

export const TOAST_MESSAGE_KEYS: Record<ToastMessageId, string> = {
  addedToBag: "toastAddedToBag",
  pickupUnavailable: "deliveryDirectoryEmpty",
};

export { showToast, dismissToast, type ToastType } from "@/market/lib/toast-store";
