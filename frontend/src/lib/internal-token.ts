/** Shared header for Next server → Django when INTERNAL_SERVICE_TOKEN is set. */
export function internalServiceHeaders(): Record<string, string> {
  const token = (process.env.INTERNAL_SERVICE_TOKEN || "").trim();
  if (!token) return {};
  return { "X-Storebox-Internal-Token": token };
}
