type TelegramWebApp = NonNullable<NonNullable<typeof window.Telegram>["WebApp"]>;

export function getTelegramWebApp(): TelegramWebApp | null {
  if (typeof window === "undefined") return null;
  return window.Telegram?.WebApp ?? null;
}

export function tgVersionAtLeast(webApp: TelegramWebApp | null | undefined, version: string): boolean {
  if (!webApp) return false;
  try {
    return webApp.isVersionAtLeast?.(version) === true;
  } catch {
    return false;
  }
}

let verticalSwipesDisabled = false;
let telegramReadyPosted = false;

export function tgDisableVerticalSwipes(webApp: TelegramWebApp | null | undefined = getTelegramWebApp()) {
  if (!tgVersionAtLeast(webApp, "7.7") || verticalSwipesDisabled) return;
  try {
    webApp?.disableVerticalSwipes?.();
    verticalSwipesDisabled = true;
  } catch {
    // ignore
  }
}

export function syncTelegramSafeArea(webApp: TelegramWebApp | null | undefined = getTelegramWebApp()) {
  if (!webApp || typeof document === "undefined") return;
  const anyTg = webApp as TelegramWebApp & {
    safeAreaInset?: { top?: number; bottom?: number; left?: number; right?: number };
    contentSafeAreaInset?: { top?: number; bottom?: number; left?: number; right?: number };
  };
  const sa = anyTg.safeAreaInset || {};
  const csa = anyTg.contentSafeAreaInset || {};
  const root = document.documentElement;
  root.style.setProperty("--tg-safe-bottom", `${Number(sa.bottom) || 0}px`);
  root.style.setProperty("--tg-content-safe-bottom", `${Number(csa.bottom) || 0}px`);
}

/**
 * Lock layout height to Telegram's stable viewport (keyboard-independent).
 * Soft keyboard shrinks `viewportHeight` / `visualViewport` — using those for
 * `100dvh` / sheet height makes the DOM jump. Prefer `viewportStableHeight`.
 */
export function syncTelegramViewportHeight(webApp: TelegramWebApp | null | undefined = getTelegramWebApp()) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const tg = webApp || getTelegramWebApp();
  const stable = Number(tg?.viewportStableHeight);
  const live = Number(tg?.viewportHeight);
  const fallback =
    typeof window !== "undefined"
      ? window.visualViewport?.height || window.innerHeight || 0
      : 0;

  const keyboardLikely =
    Number.isFinite(stable) &&
    stable > 0 &&
    Number.isFinite(live) &&
    live > 0 &&
    stable - live >= 80;

  // Only raise / set baseline when the keyboard is not eating the viewport.
  let px = Number.isFinite(stable) && stable > 0 ? stable : fallback;
  if (keyboardLikely && Number.isFinite(stable) && stable > 0) {
    px = stable;
  } else if (!keyboardLikely && fallback > px) {
    px = fallback;
  }
  if (px > 0) {
    root.style.setProperty("--app-height", `${Math.round(px)}px`);
  }
  if (Number.isFinite(live) && live > 0) {
    root.style.setProperty("--tg-viewport-height", `${Math.round(live)}px`);
  }
}

export function tgExitFullscreen(webApp: TelegramWebApp | null | undefined = getTelegramWebApp()) {
  if (!tgVersionAtLeast(webApp, "8.0")) return;
  try {
    if (webApp?.isFullscreen) webApp.exitFullscreen?.();
  } catch {
    // ignore
  }
}

export function configureTelegramCompactViewport(
  webApp: TelegramWebApp | null | undefined = getTelegramWebApp(),
) {
  if (!webApp) return;
  if (!telegramReadyPosted) {
    try {
      webApp.ready?.();
    } catch {
      // ignore
    }
    telegramReadyPosted = true;
  }
  if (typeof document !== "undefined") {
    // Only <html> — mutating .market-root breaks SSR hydration.
    document.documentElement.classList.add("tg-webapp");
  }
  syncTelegramSafeArea(webApp);
  syncTelegramViewportHeight(webApp);
  tgDisableVerticalSwipes(webApp);
  tgExitFullscreen(webApp);
  try {
    webApp.onEvent?.("viewportChanged", () => {
      syncTelegramSafeArea(webApp);
      syncTelegramViewportHeight(webApp);
    });
  } catch {
    // ignore
  }
}

export function getTelegramInitData(): string {
  return (getTelegramWebApp()?.initData || "").trim();
}

export function isInsideTelegram(): boolean {
  return Boolean(getTelegramInitData() || getTelegramWebApp()?.initDataUnsafe?.user?.id);
}

export function openBotInTelegram(botUsername: string): void {
  const handle = botUsername.replace(/^@/, "").trim();
  if (!handle) return;
  const url = `https://t.me/${handle}`;
  const tg = getTelegramWebApp();
  try {
    tg?.openTelegramLink?.(url);
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export type DeviceLocation = { latitude: number; longitude: number };

/**
 * Telegram Mini App location (Bot API 8.0+) with browser geolocation fallback.
 * Must be called from a user gesture. Opens Telegram location settings when
 * access was previously denied.
 */
/** Skip auto-locate when TG reports device location unavailable (`location_checked`). */
export function isDeviceLocationRequestEnabled(): boolean {
  const tg = getTelegramWebApp();
  const lm = tg?.LocationManager;
  if (lm && tgVersionAtLeast(tg, "8.0")) {
    return Boolean(lm.isLocationAvailable);
  }
  return true;
}

/** Browser GPS only outside Telegram LocationManager (Caddy allows geolocation=(self)). */
function canUseBrowserGeolocation(): boolean {
  const tg = getTelegramWebApp();
  if (tg && tgVersionAtLeast(tg, "8.0") && tg.LocationManager) {
    return false;
  }
  return true;
}

function browserGeolocationFallback(): Promise<DeviceLocation | null> {
  if (!canUseBrowserGeolocation()) {
    return Promise.resolve(null);
  }
  return browserGeolocation();
}

export function requestDeviceLocation(): Promise<DeviceLocation | null> {
  const tg = getTelegramWebApp();
  const lm = tg?.LocationManager;

  if (lm && tgVersionAtLeast(tg, "8.0")) {
    return new Promise((resolve) => {
      const finish = (location: DeviceLocation | null) => resolve(location);

      const ask = () => {
        if (!lm.isLocationAvailable) {
          try {
            lm.openSettings?.();
          } catch {
            // ignore
          }
          finish(null);
          return;
        }
        if (lm.isAccessRequested && !lm.isAccessGranted) {
          try {
            lm.openSettings();
          } catch {
            // ignore
          }
          finish(null);
          return;
        }
        try {
          lm.getLocation((data) => {
            if (data && Number.isFinite(data.latitude) && Number.isFinite(data.longitude)) {
              finish({ latitude: data.latitude, longitude: data.longitude });
              return;
            }
            // First deny → Telegram settings (user gesture still active on some clients).
            if (lm.isAccessRequested && !lm.isAccessGranted) {
              try {
                lm.openSettings();
              } catch {
                // ignore
              }
            }
            finish(null);
          });
        } catch {
          void browserGeolocationFallback().then(finish);
        }
      };

      if (lm.isInited) {
        ask();
        return;
      }
      try {
        lm.init(() => ask());
      } catch {
        void browserGeolocationFallback().then(finish);
      }
    });
  }

  return browserGeolocation();
}

function browserGeolocation(): Promise<DeviceLocation | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      },
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  });
}
