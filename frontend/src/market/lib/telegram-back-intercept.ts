/** Optional intercept for Telegram BackButton — return true if handled. */

type BackIntercept = () => boolean;

let intercept: BackIntercept | null = null;

/** Register a page-local back handler. Return true to swallow the press. */
export function setTelegramBackIntercept(fn: BackIntercept | null) {
  intercept = fn;
}

export function runTelegramBackIntercept(): boolean {
  try {
    return intercept?.() === true;
  } catch {
    return false;
  }
}
