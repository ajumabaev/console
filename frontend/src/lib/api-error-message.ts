import { clientToastMessage } from "@/lib/client-toast";

/**
 * Localized toast text only — never backend English `detail`.
 * Prefer `clientToastMessage` when mapping error codes.
 */
export function apiErrorMessage(
  error: unknown,
  fallback: string,
  byCode?: Partial<Record<string, string>>,
): string {
  return clientToastMessage(error, fallback, byCode);
}
