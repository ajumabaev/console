import { ClientApiError } from "@/market/lib/api";

export function isOtpCooldownError(err: unknown): boolean {
  return err instanceof ClientApiError && err.code === "OTP_COOLDOWN";
}

/**
 * Request an OTP. A cooldown means a code was already issued recently —
 * treat that as soft success so the UI can still advance to the entry step.
 * Callers that are already on the OTP step should re-raise cooldown to show
 * the wait message instead of pretending a new code was sent.
 */
export async function requestOtpAllowingCooldown(
  task: () => Promise<void>,
): Promise<"sent" | "cooldown"> {
  try {
    await task();
    return "sent";
  } catch (err) {
    if (isOtpCooldownError(err)) return "cooldown";
    throw err;
  }
}
