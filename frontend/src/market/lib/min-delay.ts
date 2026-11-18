/** Ensure async UI actions stay in a loading state long enough to feel intentional. */

export const AUTH_BUSY_MIN_MS = 500;

/** Short pause after the 6th OTP digit so the full code is visible before spinner. */
export const OTP_SETTLE_MS = 280;

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export async function withMinDelay<T>(ms: number, task: () => Promise<T>): Promise<T> {
  const started = typeof performance !== "undefined" ? performance.now() : Date.now();
  try {
    return await task();
  } finally {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const left = ms - (now - started);
    if (left > 0) await wait(left);
  }
}
