import { ApiError } from "@/lib/api-client";

/**
 * Toast text must always be client/i18n copy — never raw API `detail`
 * (language mismatch, info leak). Map known codes when copy provides them.
 */
export function clientToastMessage(
  error: unknown,
  fallback: string,
  byCode?: Partial<Record<string, string>>,
): string {
  if (error instanceof ApiError && byCode?.[error.code]) {
    return byCode[error.code] as string;
  }
  return fallback;
}
