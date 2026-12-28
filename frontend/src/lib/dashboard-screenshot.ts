/** Set by proxy on dashboard requests with `?screenshot=1`. */
export const DASHBOARD_SCREENSHOT_HEADER = "x-dashboard-screenshot";

const SCREENSHOT_SESSION_KEY = "dashboard-screenshot";

export function isDashboardScreenshotEnv(): boolean {
  return process.env.NEXT_PUBLIC_DASHBOARD_SCREENSHOT === "1";
}

export function isDashboardScreenshotQuery(
  search: string | URLSearchParams,
): boolean {
  const params =
    typeof search === "string" ? new URLSearchParams(search) : search;
  return params.get("screenshot") === "1";
}

export function isDashboardScreenshotRequest(
  search: string | URLSearchParams,
  headerValue?: string | null,
): boolean {
  if (isDashboardScreenshotEnv()) return true;
  if (headerValue === "1") return true;
  return isDashboardScreenshotQuery(search);
}

/** Client: env, `?screenshot=1`, or sticky session after first open. */
export function isDashboardScreenshotClient(): boolean {
  if (isDashboardScreenshotEnv()) return true;
  if (typeof window === "undefined") return false;
  if (isDashboardScreenshotQuery(window.location.search)) {
    try {
      sessionStorage.setItem(SCREENSHOT_SESSION_KEY, "1");
    } catch {
      /* private mode */
    }
    return true;
  }
  try {
    return sessionStorage.getItem(SCREENSHOT_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}