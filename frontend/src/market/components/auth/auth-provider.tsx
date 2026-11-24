"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";

import { useCart } from "@/market/components/cart/cart-provider";
import { useSiteConfig } from "@/market/components/site-config-provider";
import { SplashScreen } from "@/market/components/splash-screen";
import { StatusPage } from "@/market/components/status-page";
import {
  fetchMe,
  loginWithApple,
  loginWithEmail,
  loginWithGoogle,
  logoutSession,
  requestRegister,
  verifyRegister,
  completeRegister,
  requestPasswordReset,
  confirmPasswordReset,
  changePassword,
  updateMe,
  verifyPasswordResetCode,
  requestEmailVerification,
  confirmEmailVerification,
  requestEmailLink,
  confirmEmailLink,
  requestPasswordChangeCode,
  verifyPasswordChangeCode,
  requestPhoneVerification,
  confirmPhoneVerification,
  requestPhoneAuth,
  confirmPhoneAuth,
  customerCanShop,
  type AuthUser,
} from "@/market/lib/auth";
import {
  clearCustomerBlocked,
  isCustomerBlocked,
  subscribeCustomerBlocked,
} from "@/market/lib/customer-blocked-store";
import { setCustomerAccessCanShop } from "@/market/lib/customer-access-store";
import { apiFetch, ClientApiError, ensureSession } from "@/market/lib/api";
import { accountScopeId, setActiveAccountId } from "@/market/lib/account-local-state";
import { buildPreferencePatch, canPatchMarketProfile } from "@/market/lib/preference-sync";
import { clientTimezone } from "@/market/lib/preferences";
import { stripLocale, isKnownLanguage } from "@/market/lib/i18n/locale";
import {
  clearSessionExpired,
  isSessionExpired,
  markSessionExpired,
  subscribeSessionExpired,
} from "@/market/lib/session-expired-store";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { readStoredLocale, writeStoredLocale } from "@/market/lib/locale-preference";
import { configureTelegramCompactViewport, getTelegramInitData } from "@/market/lib/telegram-webapp";
import { warmAppData } from "@/market/lib/warm-app-data";
import { isDesignMode } from "@/market/lib/design-mode";
import { isDevGateOpen } from "@/market/lib/dev-gate";
import {
  isMarketBootSessionWarm,
  markMarketBootSessionReady,
} from "@/market/lib/market-boot-session";
import type { PublicConfig } from "@/market/lib/catalog";
import type { Locale } from "@/market/lib/i18n";

const PREF_STORAGE_KEY = "storebox:pref";
const PREF_FAIL_KEY = "storebox:pref:fail_at";
const PREF_FAIL_COOLDOWN_MS = 5 * 60 * 1000;

/**
 * Boot gate — SplashScreen only while this is `"splash"`.
 * After `"ready"`, never return to splash (session refresh uses silent API calls).
 * Page/domain data loading uses skeleton UI inside routes, not splash.
 */
export type BootState =
  | "splash"
  | "denied"
  | "session_expired"
  | "maintenance"
  | "frozen"
  | "blocked"
  | "ready";

/** Kick home + catalog warm after gate — never blocks splash. */
function kickWarmAppData(locale: string, userId?: number | null) {
  void warmAppData(locale, { userId });
}

function readSession(key: string): string {
  try {
    return sessionStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function writeSession(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

function clearPreferenceSession() {
  try {
    sessionStorage.removeItem(PREF_STORAGE_KEY);
    sessionStorage.removeItem(PREF_FAIL_KEY);
  } catch {
    /* ignore */
  }
}

function preferenceFingerprint(patch: { timezone?: string; preferred_currency?: string }): string {
  return `${patch.timezone || ""}|${patch.preferred_currency || ""}`;
}

async function ensureTelegramReady(timeoutMs = 1200) {
  if (typeof window === "undefined") return null;
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const tg = window.Telegram?.WebApp;
    if (tg) {
      configureTelegramCompactViewport(tg);
      return tg;
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  return window.Telegram?.WebApp ?? null;
}

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  boot: BootState;
  /** True after first `/me` probe finishes for the current boot (avoids empty flash before orders load). */
  sessionResolved: boolean;
  /** False when CRM froze the store customer (browse-only). */
  canShop: boolean;
  requireAuth: () => boolean;
  login: (email: string, password: string) => Promise<void>;
  registerRequest: (payload: { email?: string; phone?: string }) => Promise<void>;
  registerVerify: (payload: { email?: string; phone?: string; code: string }) => Promise<string>;
  registerComplete: (payload: {
    registration_token: string;
    password: string;
    display_name: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  google: (idToken: string) => Promise<void>;
  apple: (identityToken: string, extras?: { email?: string; displayName?: string }) => Promise<void>;
  phoneRequest: (phone: string) => Promise<void>;
  phoneConfirm: (phone: string, code: string) => Promise<void>;
  resetPassword: (payload: { email?: string; phone?: string }) => Promise<void>;
  verifyResetCode: (payload: { email?: string; phone?: string; code: string }) => Promise<void>;
  confirmReset: (payload: {
    email?: string;
    phone?: string;
    code: string;
    password: string;
  }) => Promise<void>;
  updateProfile: (payload: {
    display_name?: string;
    locale?: string;
    preferred_currency?: string;
  }) => Promise<void>;
  changePassword: (payload: {
    code: string;
    password: string;
    email?: string;
    phone?: string;
  }) => Promise<void>;
  requestPasswordCode: (payload?: { email?: string; phone?: string }) => Promise<void>;
  verifyPasswordCode: (payload: { code: string; email?: string; phone?: string }) => Promise<void>;
  requestEmailCode: () => Promise<void>;
  confirmEmailCode: (code: string) => Promise<void>;
  requestEmailLinkCode: (email: string) => Promise<void>;
  confirmEmailLinkCode: (code: string) => Promise<void>;
  requestPhoneCode: (phone?: string) => Promise<void>;
  confirmPhoneCode: (code: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { locale, setLocale } = useClientLocale();
  const pathname = usePathname();
  const { refresh } = useCart();
  const { contact, telegramBotUsername } = useSiteConfig();
  const botUsername =
    telegramBotUsername ||
    (contact.telegram || "").replace(/^https?:\/\/t\.me\//i, "").replace(/^@/, "");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [displayUser, setDisplayUser] = useState<AuthUser | null>(null);
  // Must match SSR (`splash`). Reading sessionStorage in useState breaks hydration on reload.
  const [boot, setBoot] = useState<BootState>("splash");
  const [sessionResolved, setSessionResolved] = useState(false);
  const userRef = useRef(user);
  const logoutHoldRef = useRef(false);
  const logoutReleaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  userRef.current = user;

  // Isolate personal caches when Telegram / auth account changes on the same device.
  useEffect(() => {
    setActiveAccountId(accountScopeId(user));
  }, [user]);

  const loading = boot === "splash";

  const finishBootReady = useCallback(() => {
    setSessionResolved(true);
    setBoot("ready");
  }, []);

  useLayoutEffect(() => {
    if (isMarketBootSessionWarm()) {
      setBoot("ready");
    }
  }, []);

  useEffect(() => {
    if (boot === "ready") markMarketBootSessionReady();
  }, [boot]);

  const releaseLogoutHold = useCallback(() => {
    logoutHoldRef.current = false;
    setDisplayUser(null);
    if (logoutReleaseTimer.current) {
      clearTimeout(logoutReleaseTimer.current);
      logoutReleaseTimer.current = null;
    }
  }, []);

  useEffect(() => {
    if (!logoutHoldRef.current) return;
    const path = stripLocale(pathname || "");
    if (path.startsWith("/profile") || path.startsWith("/orders") || path.startsWith("/settings") || path.startsWith("/checkout")) {
      return;
    }
    releaseLogoutHold();
  }, [pathname, releaseLogoutHold]);

  const adoptProfileLocale = useCallback(
    (nextUser: AuthUser) => {
      // Logged-in source of truth is User.locale in DB — not sticky browser/TG LS.
      const profileLocale = (nextUser.locale || "").trim();
      if (!isKnownLanguage(profileLocale)) return;
      if (readStoredLocale() === profileLocale) return;
      writeStoredLocale(profileLocale as Locale);
      setLocale(profileLocale as Locale);
    },
    [setLocale],
  );

  const afterAuth = useCallback(
    async (next: AuthUser) => {
      releaseLogoutHold();
      clearSessionExpired();
      clearCustomerBlocked();
      setUser(next);
      setDisplayUser(next);
      finishBootReady();
      adoptProfileLocale(next);
      kickWarmAppData(locale);
      try {
        await refresh();
      } catch {
        /* guest bag may be empty */
      }
    },
    [refresh, releaseLogoutHold, locale, adoptProfileLocale],
  );

  // Boot gate — Telegram Mini App only. Design mode skips Telegram entirely (StarPay parity).
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        // iOS TG often full-reloads on tab change — skip splash when gate already passed this session.
        if (isMarketBootSessionWarm()) {
          const config = await apiFetch<PublicConfig>("/public/config", {
            skipAuthRefresh: true,
          }).catch(() => null);
          if (!active) return;
          if (config?.store_status === "frozen") {
            setBoot("frozen");
            return;
          }
          if (config?.maintenance || config?.store_status === "maintenance") {
            setBoot("maintenance");
            return;
          }
          try {
            const me = await fetchMe();
            if (!active) return;
            if (me?.id) {
              clearSessionExpired();
              setUser(me);
              setDisplayUser(me);
              finishBootReady();
              adoptProfileLocale(me);
              kickWarmAppData(me.locale || locale, me.id);
              return;
            }
          } catch {
            /* continue as guest-ready */
          }
          if (!active) return;
          clearSessionExpired();
          finishBootReady();
          kickWarmAppData(locale);
          return;
        }

        if (isDesignMode()) {
          const config = await apiFetch<PublicConfig>("/public/config", { skipAuthRefresh: true }).catch(
            () => null,
          );
          if (!active) return;
          if (config?.store_status === "frozen") {
            setBoot("frozen");
            return;
          }
          if (config?.maintenance || config?.store_status === "maintenance") {
            setBoot("maintenance");
            return;
          }
          try {
            const me = await fetchMe();
            if (!active) return;
            if (me?.id) {
              clearSessionExpired();
              setUser(me);
              setDisplayUser(me);
              finishBootReady();
              adoptProfileLocale(me);
              kickWarmAppData(me.locale || locale, me.id);
              return;
            }
          } catch {
            /* mock /me always succeeds; fall through to open shell */
          }
          if (!active) return;
          clearSessionExpired();
          finishBootReady();
          kickWarmAppData(locale);
          return;
        }

        const [tg, config] = await Promise.all([
          ensureTelegramReady(),
          apiFetch<PublicConfig>("/public/config", { skipAuthRefresh: true }).catch(() => null),
        ]);
        if (!active) return;

        if (config?.store_status === "frozen") {
          setBoot("frozen");
          return;
        }
        if (config?.maintenance || config?.store_status === "maintenance") {
          setBoot("maintenance");
          return;
        }

        // Dev gate: browser without Telegram initData.
        if (isDevGateOpen() && !(tg?.initData || getTelegramInitData() || "").trim()) {
          try {
            const me = await fetchMe();
            if (!active) return;
            if (me?.id) {
              clearSessionExpired();
              setUser(me);
              setDisplayUser(me);
              finishBootReady();
              adoptProfileLocale(me);
              kickWarmAppData(me.locale || locale, me.id);
              return;
            }
          } catch (error) {
            const err = error as ClientApiError;
            if (err?.code === "USER_BLOCKED" || err?.code === "CUSTOMER_BLOCKED") {
              if (active) setBoot("blocked");
              return;
            }
            if (err?.code === "MAINTENANCE_MODE") {
              if (active) setBoot("maintenance");
              return;
            }
          }
          if (!active) return;
          clearSessionExpired();
          finishBootReady();
          kickWarmAppData(locale);
          return;
        }

        const initData = (tg?.initData || getTelegramInitData() || "").trim();
        if (!initData) {
          setBoot("denied");
          return;
        }

        try {
          const me = await fetchMe();
          if (!active) return;
          if (me?.telegram_id && tg?.initDataUnsafe?.user?.id && me.telegram_id !== tg.initDataUnsafe.user.id) {
            await logoutSession();
            throw new ClientApiError("SESSION_MISMATCH", "", 401);
          }
          if (me?.id) {
            clearSessionExpired();
            setUser(me);
            setDisplayUser(me);
            finishBootReady();
            kickWarmAppData(me.locale || locale, me.id);
            return;
          }
        } catch (error) {
          const err = error as ClientApiError;
          if (err?.code === "USER_BLOCKED" || err?.code === "CUSTOMER_BLOCKED") {
            if (active) setBoot("blocked");
            return;
          }
          if (err?.code === "MAINTENANCE_MODE") {
            if (active) setBoot("maintenance");
            return;
          }
        }

        try {
          await ensureSession({ force: true });
          const login = await apiFetch<{ user: AuthUser }>("/auth/telegram", {
            method: "POST",
            body: JSON.stringify({
              timezone: clientTimezone() || null,
              locale,
            }),
            skipAuthRefresh: true,
          });
          if (!active) return;
          clearSessionExpired();
          setUser(login.user);
          setDisplayUser(login.user);
          finishBootReady();
          adoptProfileLocale(login.user);
          kickWarmAppData(login.user.locale || locale, login.user.id);
        } catch (error) {
          const err = error as ClientApiError;
          if (err?.code === "USER_BLOCKED" || err?.code === "CUSTOMER_BLOCKED") {
            if (active) setBoot("blocked");
            return;
          }
          if (err?.code === "MAINTENANCE_MODE") {
            if (active) setBoot("maintenance");
            return;
          }
          // Last resort: cookies may already be restored.
          try {
            const me = await fetchMe();
            if (!active) return;
            if (me?.id) {
              clearSessionExpired();
              setUser(me);
              setDisplayUser(me);
              finishBootReady();
              adoptProfileLocale(me);
              kickWarmAppData(me.locale || locale, me.id);
              return;
            }
          } catch {
            /* fall through */
          }
          if (active) setBoot("session_expired");
        }
      } catch (error) {
        const err = error as ClientApiError;
        if (err?.code === "MAINTENANCE_MODE") {
          if (active) setBoot("maintenance");
          return;
        }
        // Backend unreachable / unexpected boot failure → maintenance + recover poll.
        if (active) setBoot("maintenance");
      }
    })();
    return () => {
      active = false;
      if (logoutReleaseTimer.current) clearTimeout(logoutReleaseTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- boot once
  }, []);

  // Soft session refresh after gate (StarPay parity).
  useEffect(() => {
    if (boot !== "ready") return;

    const softRefresh = (force = false) => {
      void ensureSession(force ? { force: true } : undefined).then((ok) => {
        void fetchMe()
          .then((me) => {
            if (me?.id) {
              setUser(me);
              setDisplayUser(me);
              adoptProfileLocale(me);
              return;
            }
            // Guest / Telegram-less browse (dev gate): stay ready without a shopper session.
            if (isDevGateOpen() || isDesignMode() || !userRef.current?.id) {
              if (userRef.current) {
                setUser(null);
                setDisplayUser(null);
              }
              return;
            }
            // Had a logged-in shopper and lost the session.
            markSessionExpired();
          })
          .catch((error) => {
            const err = error as ClientApiError;
            if (err?.status === 401 || err?.code === "UNAUTHORIZED") {
              if (userRef.current?.id && !isDevGateOpen() && !isDesignMode()) {
                markSessionExpired();
              }
            }
          });
      });
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") softRefresh(true);
    };

    const intervalId = window.setInterval(() => softRefresh(false), 8 * 60_000);
    document.addEventListener("visibilitychange", onVisible);
    softRefresh(false);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [boot, adoptProfileLocale]);

  // Maintenance auto-recover poll (StarPay parity).
  useEffect(() => {
    if (boot !== "maintenance") return;
    let cancelled = false;
    let intervalId: number | null = null;

    const probe = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const config = await apiFetch<PublicConfig>("/public/config", { skipAuthRefresh: true });
        if (cancelled) return;
        if (!config.maintenance) window.location.reload();
      } catch {
        /* stay on maintenance */
      }
    };

    const arm = () => {
      if (intervalId !== null) window.clearInterval(intervalId);
      intervalId = null;
      if (document.visibilityState !== "visible") return;
      intervalId = window.setInterval(() => {
        void probe();
      }, 30_000);
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void probe();
        arm();
      } else if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
    };

    arm();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      if (intervalId !== null) window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [boot]);

  const retryMaintenance = useCallback(() => {
    void apiFetch<PublicConfig>("/public/config", { skipAuthRefresh: true })
      .then((config) => {
        if (!config.maintenance) {
          window.location.reload();
          return;
        }
      })
      .catch(() => {
        window.location.reload();
      });
  }, []);

  useEffect(() => {
    if (!user?.id || boot !== "ready") return;

    let cancelled = false;

    const sync = async () => {
      const patch = buildPreferencePatch(user);
      const fingerprint = patch
        ? preferenceFingerprint(patch)
        : preferenceFingerprint({
            timezone: clientTimezone().trim() || undefined,
          });

      if (!patch || !canPatchMarketProfile()) {
        if (fingerprint) writeSession(PREF_STORAGE_KEY, fingerprint);
        return;
      }

      if (readSession(PREF_STORAGE_KEY) === fingerprint) return;

      const failedAt = Number(readSession(PREF_FAIL_KEY) || "0");
      if (failedAt && Date.now() - failedAt < PREF_FAIL_COOLDOWN_MS) return;

      try {
        const next = await updateMe(patch);
        if (!cancelled) {
          writeSession(PREF_STORAGE_KEY, fingerprint);
          setUser(next);
          if (!logoutHoldRef.current) setDisplayUser(next);
        }
      } catch {
        if (!cancelled) writeSession(PREF_FAIL_KEY, String(Date.now()));
      }
    };

    void sync();
    const onVisible = () => {
      if (document.visibilityState === "visible") void sync();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user?.id, user?.timezone, user?.preferred_currency, boot]);

  const requireAuth = useCallback(() => Boolean(userRef.current?.id), []);

  const login = useCallback(
    async (email: string, password: string) => {
      await afterAuth(await loginWithEmail(email, password));
    },
    [afterAuth],
  );

  const registerRequest = useCallback(
    async (payload: { email?: string; phone?: string }) => {
      await requestRegister({ ...payload, locale });
    },
    [locale],
  );

  const registerVerify = useCallback(
    async (payload: { email?: string; phone?: string; code: string }) => {
      return verifyRegister({ ...payload, locale });
    },
    [locale],
  );

  const registerComplete = useCallback(
    async (payload: { registration_token: string; password: string; display_name: string }) => {
      await afterAuth(await completeRegister({ ...payload, locale }));
    },
    [afterAuth, locale],
  );

  const google = useCallback(
    async (idToken: string) => {
      await afterAuth(await loginWithGoogle(idToken, locale));
    },
    [afterAuth, locale],
  );

  const apple = useCallback(
    async (identityToken: string, extras?: { email?: string; displayName?: string }) => {
      await afterAuth(await loginWithApple(identityToken, locale, extras));
    },
    [afterAuth, locale],
  );

  const phoneRequest = useCallback(
    async (phone: string) => {
      await requestPhoneAuth(phone, locale);
    },
    [locale],
  );

  const phoneConfirm = useCallback(
    async (phone: string, code: string) => {
      await afterAuth(await confirmPhoneAuth(phone, code, locale));
    },
    [afterAuth, locale],
  );

  const logout = useCallback(async () => {
    const snapshot = userRef.current;
    if (snapshot) {
      logoutHoldRef.current = true;
      setDisplayUser(snapshot);
    }
    if (logoutReleaseTimer.current) {
      clearTimeout(logoutReleaseTimer.current);
      logoutReleaseTimer.current = null;
    }
    try {
      await logoutSession();
    } finally {
      clearPreferenceSession();
      setUser(null);
      setActiveAccountId(null);
      try {
        await refresh();
      } catch {
        /* ignore */
      }
      logoutReleaseTimer.current = setTimeout(() => {
        releaseLogoutHold();
      }, 800);
    }
  }, [refresh, releaseLogoutHold]);

  const resetPassword = useCallback(
    async (payload: { email?: string; phone?: string }) => {
      await requestPasswordReset({ ...payload, locale });
    },
    [locale],
  );

  const verifyResetCode = useCallback(async (payload: { email?: string; phone?: string; code: string }) => {
    await verifyPasswordResetCode(payload);
  }, []);

  const confirmReset = useCallback(
    async (payload: { email?: string; phone?: string; code: string; password: string }) => {
      await afterAuth(await confirmPasswordReset(payload));
    },
    [afterAuth],
  );

  const updateProfile = useCallback(
    async (payload: { display_name?: string; locale?: string; preferred_currency?: string }) => {
      const next = await updateMe(payload);
      setUser(next);
      if (!logoutHoldRef.current) setDisplayUser(next);
    },
    [],
  );

  const changeUserPassword = useCallback(
    async (payload: { code: string; password: string; email?: string; phone?: string }) => {
      await changePassword(payload);
    },
    [],
  );

  const requestPasswordCode = useCallback(async (payload?: { email?: string; phone?: string }) => {
    await requestPasswordChangeCode(payload);
  }, []);

  const verifyPasswordCode = useCallback(
    async (payload: { code: string; email?: string; phone?: string }) => {
      await verifyPasswordChangeCode(payload);
    },
    [],
  );

  const requestEmailCode = useCallback(async () => {
    await requestEmailVerification();
  }, []);

  const confirmEmailCode = useCallback(async (code: string) => {
    const next = await confirmEmailVerification(code);
    setUser(next);
    if (!logoutHoldRef.current) setDisplayUser(next);
  }, []);

  const requestEmailLinkCode = useCallback(async (email: string) => {
    await requestEmailLink(email);
  }, []);

  const confirmEmailLinkCode = useCallback(async (code: string) => {
    const next = await confirmEmailLink(code);
    setUser(next);
    if (!logoutHoldRef.current) setDisplayUser(next);
  }, []);

  const requestPhoneCode = useCallback(async (phone?: string) => {
    await requestPhoneVerification(phone);
  }, []);

  const confirmPhoneCode = useCallback(async (code: string) => {
    const next = await confirmPhoneVerification(code);
    setUser(next);
    if (!logoutHoldRef.current) setDisplayUser(next);
  }, []);

  const canShop = useMemo(() => customerCanShop(displayUser), [displayUser]);

  useEffect(() => {
    setCustomerAccessCanShop(canShop);
  }, [canShop]);

  const value = useMemo(
    () => ({
      user: displayUser,
      loading,
      boot,
      sessionResolved,
      canShop,
      requireAuth,
      login,
      registerRequest,
      registerVerify,
      registerComplete,
      logout,
      google,
      apple,
      phoneRequest,
      phoneConfirm,
      resetPassword,
      verifyResetCode,
      confirmReset,
      updateProfile,
      changePassword: changeUserPassword,
      requestPasswordCode,
      verifyPasswordCode,
      requestEmailCode,
      confirmEmailCode,
      requestEmailLinkCode,
      confirmEmailLinkCode,
      requestPhoneCode,
      confirmPhoneCode,
    }),
    [
      displayUser,
      loading,
      boot,
      sessionResolved,
      canShop,
      requireAuth,
      login,
      registerRequest,
      registerVerify,
      registerComplete,
      logout,
      google,
      apple,
      phoneRequest,
      phoneConfirm,
      resetPassword,
      verifyResetCode,
      confirmReset,
      updateProfile,
      changeUserPassword,
      requestPasswordCode,
      verifyPasswordCode,
      requestEmailCode,
      confirmEmailCode,
      requestEmailLinkCode,
      confirmEmailLinkCode,
      requestPhoneCode,
      confirmPhoneCode,
    ],
  );

  const runtimeSessionExpired = useSyncExternalStore(
    subscribeSessionExpired,
    isSessionExpired,
    () => false,
  );
  const runtimeCustomerBlocked = useSyncExternalStore(
    subscribeCustomerBlocked,
    isCustomerBlocked,
    () => false,
  );

  const supportUrl = contact.telegram || (contact.email ? `mailto:${contact.email}` : null);

  if (boot === "splash") {
    return <SplashScreen />;
  }

  if (boot === "maintenance") {
    return (
      <StatusPage
        kind="maintenance"
        locale={locale}
        botUsername={botUsername}
        onRetry={retryMaintenance}
      />
    );
  }

  if (boot === "frozen") {
    return (
      <StatusPage
        kind="frozen"
        locale={locale}
        botUsername={botUsername}
        onRetry={retryMaintenance}
      />
    );
  }

  if (boot === "blocked" || runtimeCustomerBlocked) {
    return (
      <StatusPage
        kind="blocked"
        locale={locale}
        botUsername={botUsername}
        supportUrl={supportUrl}
      />
    );
  }

  if (boot === "denied") {
    return <StatusPage kind="denied" locale={locale} botUsername={botUsername} />;
  }

  if (boot === "session_expired" || runtimeSessionExpired) {
    return (
      <StatusPage
        kind="session_expired"
        locale={locale}
        botUsername={botUsername}
        onRetry={() => {
          clearSessionExpired();
          window.location.reload();
        }}
      />
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
