"use client";

import {
  Bell,
  ChevronRight,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  Truck,
  X,
} from "lucide-react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";

import {
  DeliverySettingsModal,
  type DeliverySettingsPayload,
} from "@/components/dashboard/delivery-settings-modal";
import { NotifyTelegramModal } from "@/components/dashboard/notify-telegram-modal";
import {
  PaymentMethodModal,
  type PaymentMethodPayload,
} from "@/components/dashboard/payment-method-modal";
import { ConfirmModal } from "@/components/dashboard/confirm-modal";
import { FormSelect } from "@/components/dashboard/form-select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { showToast } from "@/components/toast/toast-provider";
import {
  getBotSettingsCopy,
  type BotSettingsCopy,
} from "@/content/dashboard/bot-settings";
import { getPartnerCopy } from "@/content/partner";
import { apiErrorMessage } from "@/lib/api-error-message";
import { shouldWarnTelegramProfilePartial } from "@/lib/bot-telegram";
import {
  fetchMeShell,
  patchBot,
  putPaymentMethod,
  putStoreDelivery,
  revealBotToken,
} from "@/lib/api-queries";
import {
  checkOpsNotify,
  fetchOpsSettings,
  OPS_SETTINGS_KEY,
  patchRememberedOpsSettings,
  rememberOpsSettings,
  opsFragmentCheck,
  opsFragmentLogin,
  opsFragmentLogout,
  opsMonitor,
  opsTelegramCheck,
  opsTelegramCode,
  opsTelegramConfirm,
  opsTelegramLogout,
  opsTelegramPassword,
  removeOpsAccount,
  saveOpsAccounts,
  saveOpsNotify,
  addOpsCard,
  addOpsWallet,
  removeOpsCard,
  removeOpsWallet,
  type OpsSettings,
  type OpsSettingsCard,
} from "@/lib/ops-api";
import { cn } from "@/lib/cn";
import { DEFAULT_LOCALE, getLocaleFromPathname } from "@/lib/locale";
import { useDashboardLayer } from "@/lib/dashboard-layer";
import { extractUzLocalDigits, formatUzLocalPhone, isValidUzPhone, maskPhone, toE164Uz } from "@/lib/phone";
import { deriveTonAddresses, maskTonAddress, type DerivedTonAddress } from "@/lib/ton-wallet";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import {
  QUERY_KEYS,
  markQueryCacheStale,
  peekQueryCache,
} from "@/lib/query-cache";
import type { BotResponse, MarketSetup, MeShellResponse } from "@/types/api";
import type { Locale } from "@/types/landing";

type BotSettingsPanelProps = {
  locale: Locale;
  bot?: BotResponse | null;
  onSaved?: () => void;
  /** Ops settings: no welcome card and no delivery integration. */
  hideWelcome?: boolean;
  hideDelivery?: boolean;
  /** Ops settings: payment and notifications sit on the page, without the list buttons. */
  inlineIntegrations?: boolean;
  /** Load and save the shared StarPay + Bitz settings instead of the shop. */
  opsMode?: boolean;
};

const fieldClass =
  "w-full rounded-2xl bg-inset px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent/40";

type Baseline = {
  name: string;
  description: string;
};

function apiErrorDetail(error: unknown, fallback: string): string {
  return apiErrorMessage(error, fallback);
}

type TelegramAccountRole = "fragment" | "payment";

type TelegramAccount = {
  id: string;
  phone: string;
  roles: TelegramAccountRole[];
  authorized: boolean;
  fragmentActive: boolean | null;
  paymentActive: boolean | null;
};

function toTelegramAccount(account: {
  id?: string;
  phone: string;
  roles: TelegramAccountRole[];
  authorized: boolean;
  fragment_active?: boolean | null;
  payment_active?: boolean | null;
}): TelegramAccount {
  return {
    id: account.id || account.phone,
    phone: account.phone,
    roles: account.roles,
    authorized: account.authorized,
    fragmentActive: account.fragment_active ?? null,
    paymentActive: account.payment_active ?? null,
  };
}

type AccountStep = "phone" | "otp" | "password";

type TelegramLive = {
  sendCode: (phone: string, roles: TelegramAccountRole[]) => Promise<boolean>;
  confirmCode: (phone: string, code: string, roles: TelegramAccountRole[]) => Promise<boolean>;
  confirmPassword: (phone: string, password: string, roles: TelegramAccountRole[]) => Promise<void>;
  check: (id: string) => Promise<{
    authorized: boolean;
    fragment_active?: boolean | null;
    payment_active?: boolean | null;
  }>;
  logout: (id: string) => Promise<void>;
  fragmentLogin: (id: string) => Promise<{
    authorized: boolean;
    fragment_active?: boolean | null;
    payment_active?: boolean | null;
  }>;
  fragmentCheck: (id: string) => Promise<{
    authorized: boolean;
    fragment_active?: boolean | null;
    payment_active?: boolean | null;
  }>;
  fragmentLogout: (id: string) => Promise<{
    authorized: boolean;
    fragment_active?: boolean | null;
    payment_active?: boolean | null;
  }>;
  monitor: (
    id: string,
    enabled: boolean,
  ) => Promise<{
    authorized: boolean;
    fragment_active?: boolean | null;
    payment_active?: boolean | null;
  }>;
};

function AccountListItem({
  account,
  fragment,
  payment,
  remove,
  authorize,
  check,
  logout,
  onOpen,
  onRemove,
  onAuthorize,
  onCheck,
  onLogout,
}: {
  account: TelegramAccount;
  fragment: string;
  payment: string;
  remove: string;
  authorize: string;
  check: string;
  logout: string;
  onOpen: () => void;
  onRemove: () => void;
  onAuthorize: () => void;
  onCheck: () => void;
  onLogout: () => void;
}) {
  const rowRef = useRef<HTMLLIElement>(null);
  const phoneRef = useRef<HTMLSpanElement>(null);
  const badgesRef = useRef<HTMLButtonElement>(null);
  const removeRef = useRef<HTMLButtonElement>(null);
  const [stacked, setStacked] = useState(false);
  const phone = account.phone.includes("•") ? account.phone : maskPhone(account.phone);

  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const measure = () => {
      const phoneEl = phoneRef.current;
      const removeEl = removeRef.current;
      const badgesEl = badgesRef.current;
      if (!phoneEl || !removeEl || !badgesEl) {
        setStacked(false);
        return;
      }
      const rowStyle = getComputedStyle(row);
      const gap = Number.parseFloat(rowStyle.columnGap) || 0;
      const pad =
        (Number.parseFloat(rowStyle.paddingLeft) || 0) +
        (Number.parseFloat(rowStyle.paddingRight) || 0);
      const badgeGap = Number.parseFloat(getComputedStyle(badgesEl).columnGap) || 0;
      const badgeWidth = Array.from(badgesEl.children).reduce((sum, node, index) => {
        return sum + (node as HTMLElement).offsetWidth + (index ? badgeGap : 0);
      }, 0);
      const needed = phoneEl.offsetWidth + badgeWidth + removeEl.offsetWidth + gap * 2;
      const next = needed > row.clientWidth - pad + 1;
      setStacked((current) => (current === next ? current : next));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    measure();
    return () => observer.disconnect();
  }, [account.roles, phone]);

  return (
    <li
      ref={rowRef}
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-inset px-3 py-3"
    >
      <button
        type="button"
        className="min-w-0 flex-1 truncate text-left text-sm font-medium tabular-nums text-ink"
        onClick={onOpen}
      >
        <span ref={phoneRef}>{phone}</span>
      </button>
      <button
        ref={badgesRef}
        type="button"
        className={cn(
          "flex max-w-full flex-wrap gap-1.5",
          stacked ? "order-2 basis-full justify-start" : "shrink-0 justify-end",
        )}
        onClick={onOpen}
      >
        {account.roles.map((item) => (
          <span
            key={item}
            className={cn(
              "inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold",
              item === "fragment"
                ? "bg-[color-mix(in_srgb,#6366f1_16%,transparent)] text-[#4f46e5] dark:text-[#a5b4fc]"
                : "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
            )}
          >
            {item === "fragment" ? fragment : payment}
          </span>
        ))}
      </button>
      <button
        ref={removeRef}
        type="button"
        className={cn("shrink-0 text-xs font-medium text-danger", stacked && "order-1")}
        onClick={onRemove}
      >
        {remove}
      </button>
      <div className="flex basis-full flex-wrap gap-2">
        {account.authorized ? null : (
          <Button type="button" variant="accent" className="h-9 rounded-full px-3 text-xs" onClick={onAuthorize}>
            {authorize}
          </Button>
        )}
        {account.authorized ? (
          <Button type="button" variant="danger" className="h-9 rounded-full px-3 text-xs" onClick={onLogout}>
            {logout}
          </Button>
        ) : null}
      </div>
      <Button
        type="button"
        variant="secondary"
        className="h-9 w-full basis-full rounded-full px-3 text-xs"
        onClick={onCheck}
      >
        {check}
      </Button>
    </li>
  );
}

function TelegramAccountsCard({
  copy,
  accounts,
  onChange,
  onRemove,
  onCommit,
  onReload,
  live,
}: {
  copy: BotSettingsCopy["telegramAccounts"];
  accounts: TelegramAccount[];
  onChange: (next: TelegramAccount[]) => void;
  onRemove?: (account: TelegramAccount) => Promise<void>;
  onCommit?: () => Promise<void>;
  onReload?: () => Promise<void>;
  live?: TelegramLive;
}) {
  const titleId = useId();
  const actionsTitleId = useId();
  const [open, setOpen] = useState(false);
  const [authId, setAuthId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [roleTab, setRoleTab] = useState<TelegramAccountRole>("fragment");
  const [actionBusy, setActionBusy] = useState("");
  const [pendingLogout, setPendingLogout] = useState<string | null>(null);
  const [step, setStep] = useState<AccountStep>("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [passwordRequired, setPasswordRequired] = useState(false);
  const [roles, setRoles] = useState<TelegramAccountRole[]>(["fragment"]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const phoneRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const close = () => {
    setOpen(false);
    setAuthId(null);
  };

  const layerOpen = open || selectedId != null;
  const dismissLayer = () => {
    if (open) close();
    else setSelectedId(null);
  };

  useDashboardLayer(layerOpen, dismissLayer);

  useEffect(() => {
    if (!layerOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismissLayer();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [layerOpen, open]);

  const openModal = () => {
    setAuthId(null);
    setRoles(["fragment"]);
    setPhone("");
    setCode("");
    setPassword("");
    setPasswordRequired(false);
    setError("");
    setStep("phone");
    setOpen(true);
  };

  const openAuth = (account: TelegramAccount) => {
    setSelectedId(null);
    setAuthId(account.id);
    setRoles(account.roles);
    setPhone("");
    setCode("");
    setPassword("");
    setPasswordRequired(false);
    setError("");
    setStep("phone");
    setOpen(true);
  };

  const activeRoles = () => roles;

  const finish = async (authorized = true) => {
    if (onCommit) {
      try {
        await onCommit();
      } catch {
        return;
      }
      close();
      return;
    }
    if (authId) {
      onChange(accounts.map((account) => (account.id === authId ? { ...account, authorized } : account)));
      close();
      return;
    }
    if (roles.length === 0) return;
    const value = toE164Uz(enteredPhone());
    onChange([
      ...accounts,
      { id: value, phone: value, roles, authorized, fragmentActive: null, paymentActive: null },
    ]);
    close();
  };

  const explain = (error: unknown, fallback: string) => {
    const message = apiErrorMessage(error, fallback, {
      ...getPartnerCopy(getLocaleFromPathname(window.location.pathname) ?? DEFAULT_LOCALE).errors,
      CODE_INVALID: copy.codeRejected,
      CODE_EXPIRED: copy.codeExpired,
      PHONE_INVALID: copy.phoneRejected,
      TELEGRAM_API_MISSING: copy.authFailed,
      TELEGRAM_AUTH_FAILED: copy.authFailed,
      LOGOUT_BUSY: copy.logoutFailed,
      MONITOR_NEEDS_AUTH: copy.monitorNeedsAuth,
      ACCOUNT_NOT_FOUND: copy.unauthorized,
      FRAGMENT_AUTH_FAILED: copy.fragmentFailed,
      FRAGMENT_NOT_CONFIGURED: copy.fragmentFailed,
      FRAGMENT_AUTH_IN_PROGRESS: copy.fragmentWait,
      FRAGMENT_AUTH_TIMEOUT: copy.fragmentTimeout,
      FEATURE_UNAVAILABLE: copy.unavailable,
    });
    setError(message);
    showToast(message, "error");
  };

  const enteredPhone = () => extractUzLocalDigits(phoneRef.current?.value ?? phone);
  const enteredCode = () => (codeRef.current?.value ?? code).replace(/\D/g, "").slice(0, 10);

  const resendCode = async () => {
    if (busy || !live) return;
    setError("");
    setBusy(true);
    try {
      await live.sendCode(toE164Uz(enteredPhone()), activeRoles());
      setCode("");
      showToast(copy.resendSent, "success");
    } catch (error: unknown) {
      explain(error, copy.phoneRejected);
    } finally {
      setBusy(false);
    }
  };

  const next = async () => {
    if (busy) return;
    if (step === "phone") {
      const digits = enteredPhone();
      if (digits !== phone) setPhone(digits);
      if (!isValidUzPhone(digits)) {
        setError(copy.phoneInvalid);
        return;
      }
      if (!authId && roles.length === 0) {
        setError(copy.rolesInvalid);
        return;
      }
      setError("");
      if (!live) {
        setStep("otp");
        return;
      }
      setBusy(true);
      try {
        const already = await live.sendCode(toE164Uz(digits), activeRoles());
        if (already) {
          await finish(true);
          return;
        }
        setStep("otp");
      } catch (error: unknown) {
        explain(error, copy.phoneRejected);
      } finally {
        setBusy(false);
      }
      return;
    }
    if (step === "otp") {
      const digits = enteredCode();
      if (digits !== code) setCode(digits);
      if (!/^\d{5,10}$/.test(digits)) {
        setError(copy.codeInvalid);
        return;
      }
      setError("");
      if (!live) {
        if (passwordRequired) setStep("password");
        else await finish();
        return;
      }
      setBusy(true);
      try {
        const needPassword = await live.confirmCode(toE164Uz(enteredPhone()), digits, activeRoles());
        if (needPassword) {
          setPasswordRequired(true);
          setStep("password");
          return;
        }
        await finish(true);
      } catch (error: unknown) {
        explain(error, copy.codeRejected);
      } finally {
        setBusy(false);
      }
      return;
    }
    if (!password.trim()) {
      setError(copy.passwordInvalid);
      return;
    }
    if (!live) {
      await finish();
      return;
    }
    setBusy(true);
    try {
      await live.confirmPassword(toE164Uz(enteredPhone()), password, activeRoles());
      await finish(true);
    } catch (error: unknown) {
      explain(error, copy.authFailed);
    } finally {
      setBusy(false);
    }
  };

  const selected = accounts.find((account) => account.id === selectedId) ?? null;

  return (
    <section className="flex min-w-0 flex-col rounded-2xl bg-surface p-4 sm:p-5">
      <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">{copy.title}</h2>
      {accounts.length === 0 ? (
        <p className="mb-4 text-sm text-muted">{copy.empty}</p>
      ) : (
        <ul className="mb-4 space-y-2">
          {accounts.map((account) => (
            <AccountListItem
              key={account.id}
              account={account}
              fragment={copy.fragment}
              payment={copy.payment}
              remove={copy.remove}
              authorize={copy.authorize}
              check={copy.check}
              logout={copy.logout}
              onOpen={() => {
                setRoleTab(account.roles.includes("fragment") ? "fragment" : "payment");
                setSelectedId(account.id);
              }}
              onRemove={() => setPendingRemove(account.id)}
              onAuthorize={() => openAuth(account)}
              onCheck={() => {
                if (!live) return;
                void live.check(account.id).then((result) => {
                  onChange(
                    accounts.map((item) =>
                      item.id === account.id
                        ? {
                            ...item,
                            authorized: result.authorized,
                            fragmentActive: result.fragment_active ?? item.fragmentActive,
                            paymentActive: result.payment_active ?? item.paymentActive,
                          }
                        : item,
                    ),
                  );
                  showToast(copy.checked, "success");
                }).catch((error: unknown) => explain(error, copy.authFailed));
              }}
              onLogout={() => setPendingLogout(account.id)}
            />
          ))}
        </ul>
      )}
      <div className="space-y-2">
        <Button
          type="button"
          variant="outline"
          className="h-10 w-full rounded-full text-sm sm:w-fit"
          onClick={openModal}
        >
          {copy.add}
        </Button>
      </div>
      <ConfirmModal
        open={pendingRemove != null}
        title={copy.removeTitle}
        description={copy.removeBody}
        confirmLabel={copy.confirm}
        cancelLabel={copy.cancel}
        danger={false}
        loading={removing}
        onConfirm={() => {
          if (!pendingRemove || removing) return;
          const account = accounts.find((item) => item.id === pendingRemove);
          if (!account) {
            setPendingRemove(null);
            return;
          }
          if (!onRemove) {
            onChange(accounts.filter((item) => item.id !== account.id));
            setPendingRemove(null);
            return;
          }
          setRemoving(true);
          void onRemove(account)
            .then(() => setPendingRemove(null))
            .finally(() => setRemoving(false));
        }}
        onClose={() => {
          if (!removing) setPendingRemove(null);
        }}
      />
      <ConfirmModal
        open={pendingLogout != null}
        title={copy.logoutTitle}
        description={copy.logoutBody}
        confirmLabel={copy.confirm}
        cancelLabel={copy.cancel}
        danger={false}
        onConfirm={() => {
          if (!pendingLogout) return;
          const account = accounts.find((item) => item.id === pendingLogout);
          const mark = () => {
            onChange(
              accounts.map((item) =>
                item.id === pendingLogout ? { ...item, authorized: false } : item,
              ),
            );
            setPendingLogout(null);
          };
          if (!live || !account) {
            mark();
            return;
          }
          void live.logout(account.id).then(async () => {
            setPendingLogout(null);
            if (onReload) await onReload();
            else mark();
          }).catch((error: unknown) => {
            explain(error, copy.logoutFailed);
            setPendingLogout(null);
          });
        }}
        onClose={() => {
          setSelectedId(pendingLogout);
          setPendingLogout(null);
        }}
      />
      {selected ? (
        <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/55"
            aria-label={copy.cancel}
            onClick={() => setSelectedId(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={actionsTitleId}
            className="relative z-10 flex w-full max-w-md flex-col rounded-t-2xl bg-surface p-4 sm:rounded-2xl sm:p-5"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <h2 id={actionsTitleId} className="text-base font-semibold tracking-tight text-ink">
                {selected.phone.includes("•") ? selected.phone : maskPhone(selected.phone)}
              </h2>
              <button
                type="button"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
                aria-label={copy.cancel}
                onClick={() => setSelectedId(null)}
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
            {selected.roles.includes("fragment") && selected.roles.includes("payment") ? (
              <div role="tablist" className="mb-4 flex flex-wrap gap-2">
                {(["fragment", "payment"] as const).map((item) => (
                  <button
                    key={item}
                    type="button"
                    role="tab"
                    aria-selected={roleTab === item}
                    className={cn(
                      "inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-medium transition-colors",
                      roleTab === item ? "bg-accent text-on-accent" : "bg-inset text-muted hover:text-ink",
                    )}
                    onClick={() => setRoleTab(item)}
                  >
                    {item === "fragment" ? copy.fragment : copy.payment}
                  </button>
                ))}
              </div>
            ) : null}
            {(() => {
              const paymentTab =
                selected.roles.includes("payment") &&
                (!selected.roles.includes("fragment") || roleTab === "payment");
              const tabActive = paymentTab
                ? Boolean(selected.paymentActive)
                : Boolean(selected.fragmentActive);
              return (
                <div className="mb-4 flex items-center justify-between gap-3">
                  <span className="text-sm text-ink">{copy.status}</span>
                  <span
                    className={cn(
                      "inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold",
                      tabActive
                        ? "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success"
                        : "bg-inset text-muted",
                    )}
                  >
                    {tabActive ? copy.active : copy.inactive}
                  </span>
                </div>
              );
            })()}
            <div className="flex flex-col gap-2">
              {(selected.roles.includes("payment") &&
              (!selected.roles.includes("fragment") || roleTab === "payment")
                ? (
                  <>
                    <Button
                      type="button"
                      variant={selected.paymentActive ? "outline" : "accent"}
                      className="h-10 rounded-full text-sm"
                      loading={actionBusy === "monitor"}
                      disabled={Boolean(actionBusy)}
                      onClick={() => {
                        if (!live) return;
                        if (!selected.paymentActive && !selected.authorized) {
                          showToast(copy.monitorNeedsAuth, "info");
                          return;
                        }
                        setActionBusy("monitor");
                        void live.monitor(selected.id, !selected.paymentActive).then((result) => {
                          onChange(accounts.map((item) => item.id === selected.id ? {
                            ...item,
                            authorized: result.authorized,
                            fragmentActive: result.fragment_active ?? item.fragmentActive,
                            paymentActive: result.payment_active ?? false,
                          } : item));
                        }).catch((error: unknown) => explain(error, copy.authFailed))
                          .finally(() => setActionBusy(""));
                      }}
                    >
                      {selected.paymentActive ? copy.stop : copy.start}
                    </Button>
                    {selected.authorized ? null : (
                      <Button type="button" variant="accent" className="h-10 rounded-full text-sm" onClick={() => openAuth(selected)}>
                        {copy.authorize}
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 rounded-full text-sm"
                      loading={actionBusy === "payment-check"}
                      disabled={Boolean(actionBusy)}
                      onClick={() => {
                        if (!live) return;
                        setActionBusy("payment-check");
                        void live.check(selected.id).then((result) => {
                          onChange(accounts.map((item) => item.id === selected.id ? {
                            ...item,
                            paymentActive: result.payment_active ?? item.paymentActive,
                          } : item));
                          showToast(copy.checked, "success");
                        }).catch((error: unknown) => explain(error, copy.authFailed))
                          .finally(() => setActionBusy(""));
                      }}
                    >
                      {copy.check}
                    </Button>
                    {selected.paymentActive ? (
                      <Button
                        type="button"
                        variant="danger"
                        className="h-10 rounded-full text-sm"
                        disabled={Boolean(actionBusy)}
                        onClick={() => {
                          if (!live) return;
                          setActionBusy("monitor");
                          void live.monitor(selected.id, false).then((result) => {
                            onChange(accounts.map((item) => item.id === selected.id ? {
                              ...item,
                              paymentActive: result.payment_active ?? false,
                            } : item));
                          }).catch((error: unknown) => explain(error, copy.logoutFailed))
                            .finally(() => setActionBusy(""));
                        }}
                      >
                        {copy.logout}
                      </Button>
                    ) : null}
                  </>
                ) : (
                  <>
                    {selected.fragmentActive ? null : (
                      <Button
                        type="button"
                        variant="accent"
                        className="h-10 rounded-full text-sm"
                        loading={actionBusy === "fragment-login"}
                        disabled={Boolean(actionBusy) || !live}
                        onClick={() => {
                          if (!live) return;
                          setActionBusy("fragment-login");
                          void live.fragmentLogin(selected.id).then((result) => {
                            onChange(accounts.map((item) => item.id === selected.id ? {
                              ...item,
                              fragmentActive: result.fragment_active ?? true,
                            } : item));
                          }).catch((error: unknown) => explain(error, copy.fragmentFailed))
                            .finally(() => setActionBusy(""));
                        }}
                      >
                        {copy.authorize}
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 rounded-full text-sm"
                      loading={actionBusy === "fragment-check"}
                      disabled={Boolean(actionBusy) || !live}
                      onClick={() => {
                        if (!live) return;
                        setActionBusy("fragment-check");
                        void live.fragmentCheck(selected.id).then((result) => {
                          onChange(accounts.map((item) => item.id === selected.id ? {
                            ...item,
                            fragmentActive: result.fragment_active ?? item.fragmentActive,
                          } : item));
                          showToast(copy.checked, "success");
                        }).catch((error: unknown) => explain(error, copy.fragmentFailed))
                          .finally(() => setActionBusy(""));
                      }}
                    >
                      {copy.check}
                    </Button>
                    {selected.fragmentActive ? (
                      <Button
                        type="button"
                        variant="danger"
                        className="h-10 rounded-full text-sm"
                        disabled={Boolean(actionBusy) || !live}
                        onClick={() => {
                          if (!live) return;
                          setActionBusy("fragment-logout");
                          void live.fragmentLogout(selected.id).then((result) => {
                            onChange(accounts.map((item) => item.id === selected.id ? {
                              ...item,
                              fragmentActive: result.fragment_active ?? false,
                            } : item));
                          }).catch((error: unknown) => explain(error, copy.logoutFailed))
                            .finally(() => setActionBusy(""));
                        }}
                      >
                        {copy.logout}
                      </Button>
                    ) : null}
                  </>
                ))}
            </div>
            {actionBusy === "fragment-login" ? (
              <p className="mt-3 text-xs text-muted">{copy.fragmentWait}</p>
            ) : null}
          </div>
        </div>
      ) : null}
      {open ? (
        <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/55"
            aria-label={copy.cancel}
            onClick={close}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="relative z-10 flex w-full max-w-md flex-col rounded-t-2xl bg-surface p-4 sm:rounded-2xl sm:p-5"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <h2 id={titleId} className="text-base font-semibold tracking-tight text-ink">
                {authId ? copy.authorize : copy.add}
              </h2>
              <button
                type="button"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
                aria-label={copy.cancel}
                onClick={close}
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
            {step === "phone" ? (
              <div className="space-y-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-muted">{copy.phone}</span>
                  <div className="flex gap-2">
                    <span className="inline-flex min-h-11 shrink-0 items-center rounded-2xl bg-inset px-3.5 text-sm font-medium tabular-nums text-ink">
                      +998
                    </span>
                    <input
                      ref={phoneRef}
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      value={formatUzLocalPhone(phone)}
                      onChange={(event) => {
                        setPhone(extractUzLocalDigits(event.target.value));
                        setError("");
                      }}
                      className={cn(fieldClass, error && "ring-2 ring-danger")}
                    />
                  </div>
                </label>
                {authId ? null : <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-muted">{copy.purpose}</span>
                  <div className="flex flex-wrap items-center justify-start gap-x-4 gap-y-1">
                  {(["fragment", "payment"] as const).map((item) => {
                    const label = item === "fragment" ? copy.fragment : copy.payment;
                    return (
                      <Checkbox
                        key={item}
                        checked={roles.includes(item)}
                        aria-label={label}
                        label={label}
                        onChange={() => {
                          setRoles((current) =>
                            current.includes(item)
                              ? current.filter((role) => role !== item)
                              : [...current, item],
                          );
                          setError("");
                        }}
                      />
                    );
                  })}
                  </div>
                </div>}
              </div>
            ) : null}
            {step === "otp" ? (
              <>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-muted">{copy.code}</span>
                <input
                  ref={codeRef}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={10}
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value.replace(/\D/g, "").slice(0, 10));
                    setError("");
                  }}
                  className={cn(fieldClass, "tabular-nums tracking-[0.2em]", error && "ring-2 ring-danger")}
                />
              </label>
              <Button
                type="button"
                variant="outline"
                className="mt-3 h-10 w-full rounded-full px-4 text-sm sm:w-fit"
                disabled={busy || !live}
                onClick={() => void resendCode()}
              >
                {copy.resend}
              </Button>
              </>
            ) : null}
            {step === "password" ? (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-muted">{copy.password}</span>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError("");
                  }}
                  className={cn(fieldClass, error && "ring-2 ring-danger")}
                />
              </label>
            ) : null}
            {error ? <p className="mt-2 text-xs text-danger">{error}</p> : null}
            {busy && activeRoles().includes("fragment") ? (
              <p className="mt-2 text-xs text-muted">{copy.fragmentWait}</p>
            ) : null}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              {step === "phone" ? (
                <Button type="button" variant="outline" className="h-10 rounded-full px-4 text-sm" onClick={close}>
                  {copy.cancel}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 rounded-full px-4 text-sm"
                  onClick={() => {
                    setError("");
                    setStep(step === "password" ? "otp" : "phone");
                  }}
                >
                  {copy.back}
                </Button>
              )}
              <Button type="button" variant="accent" className="h-10 rounded-full px-4 text-sm" loading={busy} disabled={busy} onClick={() => void next()}>
                {copy.next}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

type TonWallet = { id: string; mnemonic: string; version: string; address: string };

function TonWalletCard({
  copy,
  wallets,
  onChange,
  onRemove,
  onCommit,
}: {
  copy: BotSettingsCopy["wallet"];
  wallets: TonWallet[];
  onChange: (next: TonWallet[]) => void;
  onRemove?: (wallet: TonWallet) => Promise<void>;
  onCommit?: (wallet: TonWallet) => Promise<void>;
}) {
  const titleId = useId();
  const detailTitleId = useId();
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingRemove, setPendingRemove] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [step, setStep] = useState<"mnemonic" | "address">("mnemonic");
  const [mnemonic, setMnemonic] = useState("");
  const [options, setOptions] = useState<DerivedTonAddress[]>([]);
  const [version, setVersion] = useState("");
  const [address, setAddress] = useState("");
  const [deriving, setDeriving] = useState(false);
  const [error, setError] = useState("");
  const [editOptions, setEditOptions] = useState<DerivedTonAddress[]>([]);
  const [editVersion, setEditVersion] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const addresses = options.filter((item) => item.version === version);
  const selected = wallets.find((wallet) => wallet.id === selectedId) ?? null;

  const close = () => {
    setOpen(false);
    setStep("mnemonic");
    setMnemonic("");
    setOptions([]);
    setVersion("");
    setAddress("");
    setDeriving(false);
    setError("");
  };

  useEffect(() => {
    const wallet = wallets.find((item) => item.id === selectedId);
    if (!wallet) return;
    let cancelled = false;
    setEditVersion(wallet.version);
    setEditAddress(wallet.address);
    if (!wallet.mnemonic.trim()) {
      setEditOptions([{ version: wallet.version, address: wallet.address }]);
      return;
    }
    void deriveTonAddresses(wallet.mnemonic).then((derived) => {
      if (cancelled) return;
      setEditOptions(derived);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedId, selected?.mnemonic]);

  const editAddresses = editOptions.filter((item) => item.version === editVersion);
  const editDirty =
    selected != null &&
    editVersion !== "" &&
    (editVersion !== selected.version || editAddress !== selected.address);

  const applyWallet = (nextVersion: string, nextAddress: string) => {
    if (!selectedId || !nextVersion || !nextAddress) return;
    onChange(
      wallets.map((wallet) =>
        wallet.id === selectedId ? { ...wallet, version: nextVersion, address: nextAddress } : wallet,
      ),
    );
  };

  useDashboardLayer(open || selectedId != null, () => {
    if (open) close();
    else setSelectedId(null);
  });

  useEffect(() => {
    if (!open && !selectedId) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (open) close();
      else setSelectedId(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, selectedId]);

  const next = async () => {
    if (step === "mnemonic") {
      const value = mnemonic.trim().replace(/\s+/g, " ");
      if (!value) {
        setError(copy.invalid);
        return;
      }
      setDeriving(true);
      setError("");
      try {
        const derived = await deriveTonAddresses(value);
        if (!derived.length) {
          setError(copy.deriveFailed);
          return;
        }
        setMnemonic(value);
        setOptions(derived);
        setVersion(derived[0].version);
        setAddress(derived[0].address);
        setStep("address");
      } finally {
        setDeriving(false);
      }
      return;
    }
    const chosen = addresses.find((item) => item.address === address);
    if (!version || !chosen) {
      setError(copy.deriveFailed);
      return;
    }
    const wallet = {
      id: `ton-${Date.now()}`,
      mnemonic: mnemonic.trim().replace(/\s+/g, " "),
      version,
      address: chosen.address,
    };
    if (onCommit) {
      setDeriving(true);
      try {
        await onCommit(wallet);
        close();
      } catch {
        return;
      } finally {
        setDeriving(false);
      }
      return;
    }
    onChange([...wallets, wallet]);
    close();
  };

  return (
    <section className="flex min-w-0 flex-col rounded-2xl bg-surface p-4 sm:p-5">
      <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">{copy.title}</h2>
      {wallets.length === 0 ? (
        <p className="mb-4 text-sm text-muted">{copy.empty}</p>
      ) : (
        <ul className="mb-4 space-y-2">
          {wallets.map((wallet) => (
            <li key={wallet.id} className="flex items-center gap-3 rounded-2xl bg-inset px-3 py-3">
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                onClick={() => {
                  setEditVersion(wallet.version);
                  setEditAddress(wallet.address);
                  setEditOptions([]);
                  setSelectedId(wallet.id);
                }}
              >
                <span className="inline-flex shrink-0 rounded-full bg-[color-mix(in_srgb,#0ea5e9_18%,transparent)] px-2.5 py-1 text-[11px] font-semibold text-[#0284c7] dark:text-[#38bdf8]">
                  TON
                </span>
                <span className="inline-flex shrink-0 rounded-full bg-inset px-2.5 py-1 text-[11px] font-semibold text-ink">
                  {wallet.version}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{maskTonAddress(wallet.address)}</span>
              </button>
              <button
                type="button"
                className="shrink-0 text-xs font-medium text-danger"
                onClick={() => setPendingRemove(wallet.id)}
              >
                {copy.remove}
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button
        type="button"
        variant="outline"
        className="h-10 w-full rounded-full text-sm sm:w-fit"
        onClick={() => {
          setStep("mnemonic");
          setMnemonic("");
          setOptions([]);
          setVersion("");
          setAddress("");
          setError("");
          setOpen(true);
        }}
      >
        {copy.add}
      </Button>
      <ConfirmModal
        open={pendingRemove != null}
        title={copy.removeTitle}
        description={copy.removeBody}
        confirmLabel={copy.confirm}
        cancelLabel={copy.cancel}
        danger={false}
        loading={removing}
        onConfirm={() => {
          if (!pendingRemove || removing) return;
          const wallet = wallets.find((item) => item.id === pendingRemove);
          if (!wallet) {
            setPendingRemove(null);
            return;
          }
          if (!onRemove) {
            onChange(wallets.filter((item) => item.id !== wallet.id));
            setPendingRemove(null);
            setSelectedId(null);
            return;
          }
          setRemoving(true);
          void onRemove(wallet)
            .then(() => {
              setPendingRemove(null);
              setSelectedId(null);
            })
            .finally(() => setRemoving(false));
        }}
        onClose={() => {
          if (!removing) setPendingRemove(null);
        }}
      />
      {selected ? (
        <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/55"
            aria-label={copy.cancel}
            onClick={() => setSelectedId(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={detailTitleId}
            className="relative z-10 flex w-full max-w-md flex-col rounded-t-2xl bg-surface p-4 sm:rounded-2xl sm:p-5"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <h2 id={detailTitleId} className="text-base font-semibold tracking-tight text-ink">
                {copy.title}
              </h2>
              <button
                type="button"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
                aria-label={copy.cancel}
                onClick={() => setSelectedId(null)}
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
            <div className="space-y-4">
              <FormSelect
                label={copy.version}
                value={editVersion || selected.version}
                manageLayer={false}
                panelZIndex={100}
                options={(editOptions.length ? editOptions : [{ version: selected.version, address: selected.address }]).map((item) => ({
                  value: item.version,
                  label: item.version,
                }))}
                onChange={(nextVersion) => {
                  const nextAddress = editOptions.find((item) => item.version === nextVersion)?.address ?? "";
                  setEditVersion(nextVersion);
                  if (nextAddress) setEditAddress(nextAddress);
                }}
              />
              <FormSelect
                label={copy.address}
                value={editAddress || selected.address}
                manageLayer={false}
                panelZIndex={100}
                options={(editAddresses.length ? editAddresses : [{ version: selected.version, address: selected.address }]).map((item) => ({
                  value: item.address,
                  label: item.address,
                }))}
                onChange={(nextAddress) => setEditAddress(nextAddress)}
              />
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-full px-4 text-sm"
                onClick={() => setSelectedId(null)}
              >
                {copy.cancel}
              </Button>
              <Button
                type="button"
                variant="accent"
                className="h-10 rounded-full px-4 text-sm"
                disabled={!editDirty}
                onClick={() => {
                  applyWallet(editVersion, editAddress);
                  setSelectedId(null);
                }}
              >
                {copy.save}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      {open ? (
        <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/55"
            aria-label={copy.cancel}
            onClick={close}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="relative z-10 flex w-full max-w-md flex-col rounded-t-2xl bg-surface p-4 sm:rounded-2xl sm:p-5"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <h2 id={titleId} className="text-base font-semibold tracking-tight text-ink">
                {copy.add}
              </h2>
              <button
                type="button"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
                aria-label={copy.cancel}
                onClick={close}
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
            {step === "mnemonic" ? (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-muted">{copy.mnemonic}</span>
                <textarea
                  rows={4}
                  value={mnemonic}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) => {
                    setMnemonic(event.target.value);
                    setError("");
                  }}
                  className={cn(fieldClass, "resize-none", error && "ring-2 ring-danger")}
                />
              </label>
            ) : (
              <div className="space-y-4">
                <FormSelect
                  label={copy.version}
                  value={version}
                  manageLayer={false}
                  panelZIndex={100}
                  options={options.map((item) => ({ value: item.version, label: item.version }))}
                  onChange={(nextVersion) => {
                    const nextAddress = options.find((item) => item.version === nextVersion)?.address ?? "";
                    setVersion(nextVersion);
                    setAddress(nextAddress);
                    setError("");
                  }}
                />
                <FormSelect
                  label={copy.address}
                  value={address}
                  manageLayer={false}
                  panelZIndex={100}
                  options={addresses.map((item) => ({ value: item.address, label: item.address }))}
                  onChange={(nextAddress) => {
                    setAddress(nextAddress);
                    setError("");
                  }}
                />
              </div>
            )}
            {error ? <p className="mt-2 text-xs text-danger">{error}</p> : null}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              {step === "mnemonic" ? (
                <Button type="button" variant="outline" className="h-10 rounded-full px-4 text-sm" onClick={close}>
                  {copy.cancel}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 rounded-full px-4 text-sm"
                  onClick={() => {
                    setError("");
                    setStep("mnemonic");
                  }}
                >
                  {copy.back}
                </Button>
              )}
              <Button
                type="button"
                variant="accent"
                className="h-10 rounded-full px-4 text-sm"
                loading={deriving}
                onClick={() => void next()}
              >
                {copy.next}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

type CardBrand = OpsSettingsCard["brand"];

const EMPTY_CARD = { card_number: "", holder_first_name: "", holder_last_name: "", brand: "humo" as CardBrand };

function BankCardsCard({
  copy,
  fields,
  cards,
  onAdd,
  onRemove,
}: {
  copy: BotSettingsCopy;
  fields: BotSettingsCopy["paymentsModal"];
  cards: OpsSettingsCard[];
  onAdd: (card: typeof EMPTY_CARD) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState(EMPTY_CARD);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<string | null>(null);
  const brandName = (brand: CardBrand) => (brand === "uzcard" ? copy.telegramAccounts.uzcard : copy.telegramAccounts.humo);

  const submit = async () => {
    const number = draft.card_number.replace(/\D/g, "");
    const first = draft.holder_first_name.trim();
    const last = draft.holder_last_name.trim();
    const invalid =
      number.length !== 16
        ? fields.validation.cardNumberInvalid
        : first.length < 2
          ? fields.validation.holderFirstRequired
          : last.length < 2
            ? fields.validation.holderLastRequired
            : "";
    setError(invalid);
    if (invalid || busy) return;
    setBusy(true);
    try {
      await onAdd({ ...draft, card_number: number, holder_first_name: first, holder_last_name: last });
      setDraft(EMPTY_CARD);
    } catch {
      return;
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex min-w-0 flex-col rounded-2xl bg-surface p-4 sm:p-5">
      <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">{copy.cards.title}</h2>
      <ul className="mb-4 space-y-2">
        {cards.length === 0 ? (
          <li className="flex min-h-12 items-center rounded-2xl bg-inset px-3 py-3 text-sm text-muted">{copy.cards.empty}</li>
        ) : (
          cards.map((card) => (
            <li key={card.id} className="flex min-h-12 items-center gap-3 rounded-2xl bg-inset px-3 py-3">
              <span className="shrink-0 text-[11px] font-semibold text-ink">{brandName(card.brand)}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium tabular-nums text-ink">
                •••• {card.last4} · {card.holder_first_name} {card.holder_last_name}
              </span>
              <button type="button" className="shrink-0 text-xs font-medium text-danger" onClick={() => setPendingRemove(card.id)}>
                {copy.cards.remove}
              </button>
            </li>
          ))
        )}
      </ul>
      <div className="space-y-2">
        <div role="radiogroup" aria-label={fields.networkLabel} className="flex flex-wrap gap-2">
          {(["humo", "uzcard"] as const).map((item) => (
            <button
              key={item}
              type="button"
              role="radio"
              aria-checked={draft.brand === item}
              className={cn(
                "inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-medium transition-colors",
                draft.brand === item ? "bg-accent text-on-accent" : "bg-inset text-muted hover:text-ink",
              )}
              onClick={() => setDraft({ ...draft, brand: item })}
            >
              {brandName(item)}
            </button>
          ))}
        </div>
        <input
          inputMode="numeric"
          autoComplete="off"
          aria-label={fields.cardNumber}
          placeholder={fields.cardNumber}
          value={draft.card_number.replace(/(\d{4})(?=\d)/g, "$1 ")}
          onChange={(event) => setDraft({ ...draft, card_number: event.target.value.replace(/\D/g, "").slice(0, 16) })}
          className={fieldClass}
        />
        {(["holder_first_name", "holder_last_name"] as const).map((key) => {
          const label = key === "holder_first_name" ? fields.holderFirstName : fields.holderLastName;
          return (
            <input
              key={key}
              autoComplete="off"
              aria-label={label}
              placeholder={label}
              maxLength={64}
              value={draft[key]}
              onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
              className={fieldClass}
            />
          );
        })}
        {error ? <p className="text-xs text-danger">{error}</p> : null}
        <Button type="button" variant="outline" className="h-10 w-full rounded-full text-sm sm:w-fit" loading={busy} disabled={busy} onClick={() => void submit()}>
          {copy.cards.add}
        </Button>
      </div>
      <ConfirmModal
        open={pendingRemove != null}
        title={copy.cards.removeTitle}
        description={copy.cards.removeBody}
        confirmLabel={copy.wallet.confirm}
        cancelLabel={copy.wallet.cancel}
        danger={false}
        loading={busy}
        onConfirm={() => {
          if (!pendingRemove || busy) return;
          setBusy(true);
          void onRemove(pendingRemove)
            .then(() => setPendingRemove(null))
            .catch(() => undefined)
            .finally(() => setBusy(false));
        }}
        onClose={() => {
          if (!busy) setPendingRemove(null);
        }}
      />
    </section>
  );
}

const EMPTY_MARKET: MarketSetup = {
  required: false,
  store_name: "",
  description: "",
  bot_username: "",
  has_token: false,
  bot_running: false,
  has_payment_method: false,
  payment_method: null,
  notify_telegram: "",
  notify_telegram_id: null,
  delivery: { free: true, price: "0" },
};

export function BotSettingsPanel({
  locale,
  bot,
  onSaved,
  hideWelcome = false,
  hideDelivery = false,
  inlineIntegrations = false,
  opsMode = false,
}: BotSettingsPanelProps) {
  const copy = useMemo(() => getBotSettingsCopy(locale), [locale]);
  const partnerErrors = getPartnerCopy(locale).errors;
  const tokenInputRef = useRef<HTMLInputElement>(null);
  const tokenInputId = useId();

  const { data: meShell, mutate: mutateMeShell } = useCachedQuery(
    QUERY_KEYS.meShell,
    () => fetchMeShell(),
    { staleMs: 45_000 },
  );

  const [marketSetup, setMarketSetup] = useState<MarketSetup>(EMPTY_MARKET);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [description, setDescription] = useState("");
  const [welcome, setWelcome] = useState("");
  const [baseline, setBaseline] = useState<Baseline>({
    name: "",
    description: "",
  });

  const [tokenVisible, setTokenVisible] = useState(false);
  const [tokenValue, setTokenValue] = useState("");
  const [tokenEditing, setTokenEditing] = useState(false);
  const [tokenDraft, setTokenDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [paymentsOpen, setPaymentsOpen] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [savingDelivery, setSavingDelivery] = useState(false);
  const [paymentForm, setPaymentForm] = useState({ dirty: false, busy: false });
  const [notifyForm, setNotifyForm] = useState({ dirty: false, busy: false });
  const [saveSignal, setSaveSignal] = useState(0);
  const [wallets, setWallets] = useState<TonWallet[]>([]);
  const [walletsBase, setWalletsBase] = useState("[]");
  const [accounts, setAccounts] = useState<TelegramAccount[]>([]);
  const [accountsBase, setAccountsBase] = useState("[]");
  const [cards, setCards] = useState<OpsSettingsCard[]>([]);
  const seenWalletSave = useRef(0);

  const applyOpsSettings = (data: OpsSettings) => {
    setCards(data.cards || []);
    setMarketSetup((current) => ({
      ...current,
      notify_telegram: data.notify_telegram || "",
      notify_telegram_id: data.notify_telegram_id,
    }));
    const nextWallets = (data.wallets || []).map((wallet) => ({ ...wallet, mnemonic: "" }));
    const nextAccounts = (data.accounts || []).map((account) => toTelegramAccount(account));
    const walletsKey = JSON.stringify(nextWallets);
    const accountsKey = JSON.stringify(nextAccounts);
    setWallets(nextWallets);
    setWalletsBase(walletsKey);
    setAccounts(nextAccounts);
    setAccountsBase(accountsKey);
  };

  useEffect(() => {
    if (!bot) return;
    const next: Baseline = {
      name: bot.display_name || "",
      description: bot.description || "",
    };
    setBaseline(next);
    setName(next.name);
    setUsername(bot.username || "");
    setDescription(next.description);
    setWelcome(bot.welcome_message || "");
    setTokenValue("");
    setTokenVisible(false);
    setTokenEditing(!bot.has_token);
    setTokenDraft("");
  }, [bot]);

  useEffect(() => {
    if (opsMode || !meShell?.market_setup) return;
    const next = meShell.market_setup;
    setMarketSetup({
      ...next,
      delivery: next.delivery ?? { free: true, price: "0" },
    });
  }, [meShell, opsMode]);

  const settingsQuery = useCachedQuery(
    opsMode ? OPS_SETTINGS_KEY : null,
    fetchOpsSettings,
    { bypassStoreGate: true, staleMs: 120_000 },
  );
  const appliedSettings = useRef<OpsSettings | undefined>(undefined);

  useLayoutEffect(() => {
    if (!opsMode || !settingsQuery.data) return;
    if (appliedSettings.current === settingsQuery.data) return;
    const dirty =
      paymentForm.dirty ||
      notifyForm.dirty ||
      JSON.stringify(wallets) !== walletsBase ||
      JSON.stringify(accounts) !== accountsBase;
    if (appliedSettings.current && dirty) return;
    appliedSettings.current = settingsQuery.data;
    applyOpsSettings(settingsQuery.data);
  }, [
    accounts,
    accountsBase,
    notifyForm.dirty,
    opsMode,
    paymentForm.dirty,
    settingsQuery.data,
    wallets,
    walletsBase,
  ]);

  const hasToken = Boolean(bot?.has_token);

  const dirty =
    name !== baseline.name ||
    description !== baseline.description ||
    ((!hasToken || tokenEditing) && tokenDraft.trim().length > 0);
  const masked = hasToken ? bot?.token_masked || "" : "";
  const botUsername = bot?.username || marketSetup.bot_username || "";

  const syncMarketSetup = (next: MarketSetup) => {
    setMarketSetup(next);
    const cached = peekQueryCache<MeShellResponse>(QUERY_KEYS.meShell);
    if (cached) {
      mutateMeShell({ ...cached, market_setup: next });
    }
    markQueryCacheStale(QUERY_KEYS.meSettings);
  };

  const startTokenEdit = () => {
    setTokenEditing(true);
    setTokenDraft("");
    setTokenVisible(false);
    window.requestAnimationFrame(() => {
      tokenInputRef.current?.focus();
    });
  };

  const cancelTokenEdit = () => {
    if (!hasToken) {
      setTokenDraft("");
      setTokenVisible(false);
      return;
    }
    setTokenEditing(false);
    setTokenDraft("");
    setTokenVisible(false);
  };

  const copyUsername = async () => {
    const value = username.replace(/^@+/, "").trim();
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      showToast(copy.copied, "success");
    } catch (error: unknown) {
      showToast(apiErrorDetail(error, copy.general.copyUsername), "error");
    }
  };

  const copyToken = async () => {
    try {
      const revealed = tokenValue
        ? { token: tokenValue }
        : await revealBotToken();
      if (!tokenValue) setTokenValue(revealed.token);
      await navigator.clipboard.writeText(revealed.token);
      showToast(copy.copied, "success");
    } catch (error: unknown) {
      showToast(apiErrorDetail(error, copy.general.copyToken), "error");
    }
  };

  const onRevealToggle = async () => {
    if (tokenEditing) {
      setTokenVisible((prev) => !prev);
      return;
    }
    if (tokenVisible) {
      setTokenVisible(false);
      return;
    }
    try {
      if (!tokenValue) {
        const revealed = await revealBotToken();
        setTokenValue(revealed.token);
      }
      setTokenVisible(true);
    } catch (error: unknown) {
      showToast(apiErrorDetail(error, copy.general.showToken), "error");
    }
  };

  const onSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || !dirty) return;
    setSaving(true);
    try {
      const next = await patchBot({
        display_name: name,
        description,
        ...(tokenEditing && tokenDraft.trim()
          ? { token: tokenDraft.trim() }
          : {}),
      });
      setBaseline({
        name: next.display_name || "",
        description: next.description || "",
      });
      setName(next.display_name || "");
      setUsername(next.username || "");
      setDescription(next.description || "");
      setWelcome(next.welcome_message || "");
      setTokenValue("");
      setTokenVisible(false);
      setTokenEditing(false);
      setTokenDraft("");
      onSaved?.();
      showToast(copy.saved, "success");
      if (shouldWarnTelegramProfilePartial(next.telegram)) {
        showToast(copy.profilePartial, "warning");
      }
    } catch (error: unknown) {
      // Critical Telegram fail (webhook / getMe) → HTTP error; never success toast.
      // Token may already be saved and is_running flipped to false — refresh parent cache.
      showToast(
        apiErrorMessage(error, copy.saveFailed, {
          TELEGRAM_GET_ME_FAILED: copy.tokenInvalid,
          BOT_START_FAILED: copy.tokenInvalid,
          BOT_TOKEN_ALREADY_IN_USE: copy.tokenInUse,
          NOT_FOUND: copy.tokenInvalid,
        }),
        "error",
      );
      onSaved?.();
    } finally {
      setSaving(false);
    }
  };

  const onSavePayment = async (payload: PaymentMethodPayload) => {
    setSavingPayment(true);
    try {
      const result = await putPaymentMethod(payload);
      syncMarketSetup(result.market_setup);
      showToast(copy.paymentsModal.saved, "success");
      setPaymentsOpen(false);
    } catch (error: unknown) {
      showToast(
        apiErrorDetail(error, copy.paymentsModal.saveFailed),
        "error",
      );
      throw error instanceof Error ? error : new Error(String(error));
    } finally {
      setSavingPayment(false);
    }
  };

  const onSaveDelivery = async (payload: DeliverySettingsPayload) => {
    setSavingDelivery(true);
    try {
      const result = await putStoreDelivery(payload);
      syncMarketSetup(result.market_setup);
      showToast(copy.deliveryModal.saved, "success");
      setDeliveryOpen(false);
    } catch (error: unknown) {
      showToast(
        apiErrorDetail(error, copy.deliveryModal.saveFailed),
        "error",
      );
      throw error instanceof Error ? error : new Error(String(error));
    } finally {
      setSavingDelivery(false);
    }
  };

  const tokenFieldValue = tokenEditing
    ? tokenDraft
    : hasToken
      ? tokenVisible
        ? tokenValue || masked
        : masked
      : tokenDraft;

  useEffect(() => {
    if (!inlineIntegrations || saveSignal === seenWalletSave.current) return;
    seenWalletSave.current = saveSignal;
    const walletsKey = JSON.stringify(wallets);
    // Ops wallets are added and removed immediately; there is nothing to save here.
    const walletDirty = !opsMode && walletsKey !== walletsBase;
    const accountsKey = JSON.stringify(accounts);
    const accountsDirty = accountsKey !== accountsBase;
    if (!walletDirty && !accountsDirty) return;
    const onlyLocal = !paymentForm.dirty && !notifyForm.dirty;
    if (!opsMode) {
      if (walletDirty) setWalletsBase(walletsKey);
      if (accountsDirty) setAccountsBase(accountsKey);
      if (onlyLocal) showToast(copy.saved, "success");
      return;
    }
    void (async () => {
      try {
        if (accountsDirty) {
          await saveOpsAccounts(
            accounts.filter((account) => !account.phone.includes("•")).map((account) => ({
              id: account.phone,
              phone: account.phone,
              roles: account.roles,
              authorized: account.authorized,
            })),
          );
          setAccountsBase(accountsKey);
        }
        if (onlyLocal) showToast(copy.saved, "success");
      } catch (error: unknown) {
        showToast(apiErrorMessage(error, copy.saveFailed, partnerErrors), "error");
      }
    })();
  }, [accounts, accountsBase, copy.saveFailed, copy.saved, inlineIntegrations, notifyForm.dirty, opsMode, paymentForm.dirty, saveSignal, wallets, walletsBase]);

  if (inlineIntegrations) {
    if (opsMode && !settingsQuery.data && settingsQuery.coldLoad) {
      return <div className="storebox-skeleton h-64 rounded-2xl" />;
    }
    const settingsBusy = paymentForm.busy || notifyForm.busy || savingPayment;
    const settingsDirty =
      paymentForm.dirty || notifyForm.dirty || JSON.stringify(wallets) !== walletsBase || JSON.stringify(accounts) !== accountsBase;
    return (
      <div className="flex flex-col gap-4">
        <div className="grid min-w-0 grid-cols-1 items-start gap-4 sm:grid-cols-2">
          {opsMode ? (
            <BankCardsCard
              copy={copy}
              fields={copy.paymentsModal}
              cards={cards}
              onAdd={async (card) => {
                try {
                  const result = await addOpsCard(card);
                  patchRememberedOpsSettings({ cards: result.cards });
                  setCards(result.cards);
                  showToast(copy.paymentsModal.saved, "success");
                } catch (error: unknown) {
                  showToast(apiErrorMessage(error, copy.paymentsModal.saveFailed, partnerErrors), "error");
                  throw error;
                }
              }}
              onRemove={async (id) => {
                try {
                  const result = await removeOpsCard(id);
                  patchRememberedOpsSettings({ cards: result.cards });
                  setCards(result.cards);
                  showToast(copy.saved, "success");
                } catch (error: unknown) {
                  showToast(apiErrorMessage(error, copy.saveFailed, partnerErrors), "error");
                  throw error;
                }
              }}
            />
          ) : (
          <PaymentMethodModal
            embedded
            hideSave
            submitSignal={saveSignal}
            onState={setPaymentForm}
            open
            mode="settings"
            copy={copy.paymentsModal}
            initial={marketSetup.payment_method}
            submitting={savingPayment}
            onSave={onSavePayment}
            onClose={() => {}}
          />
          )}
          <div className="flex min-w-0 flex-col gap-4">
          <NotifyTelegramModal
            embedded
            hideSave
            submitSignal={saveSignal}
            onState={setNotifyForm}
            open
            copy={copy.notificationsModal}
            initialUsername={marketSetup.notify_telegram}
            botUsername={botUsername}
            chooseBots={opsMode}
            persist={opsMode ? (username) => saveOpsNotify(username) : undefined}
            checkRemote={opsMode ? (username) => checkOpsNotify(username) : undefined}
            onSaved={(next) => {
              patchRememberedOpsSettings({
                notify_telegram: next.notify_telegram,
                notify_telegram_id: next.notify_telegram_id ?? null,
              });
              syncMarketSetup({
                ...marketSetup,
                notify_telegram: next.notify_telegram,
                notify_telegram_id: next.notify_telegram_id ?? null,
              });
              const disconnected =
                !next.notify_telegram?.trim() && (next.notify_telegram_id == null);
              showToast(
                disconnected
                  ? copy.notificationsModal.disconnected
                  : copy.notificationsModal.saved,
                "success",
              );
            }}
            onClose={() => {}}
          />
          <TonWalletCard
            copy={copy.wallet}
            wallets={wallets}
            onChange={setWallets}
            onRemove={
              opsMode
                ? async (wallet) => {
                    try {
                      const result = await removeOpsWallet(wallet.id);
                      patchRememberedOpsSettings({ wallets: result.wallets });
                      const next = result.wallets.map((item) => ({ ...item, mnemonic: "" }));
                      setWallets(next);
                      setWalletsBase(JSON.stringify(next));
                      showToast(copy.saved, "success");
                    } catch (error: unknown) {
                      showToast(apiErrorMessage(error, copy.saveFailed, partnerErrors), "error");
                      throw error;
                    }
                  }
                : undefined
            }
            onCommit={
              opsMode
                ? async (wallet) => {
                    try {
                      const result = await addOpsWallet({
                        mnemonic: wallet.mnemonic,
                        version: wallet.version,
                        address: wallet.address,
                      });
                      patchRememberedOpsSettings({ wallets: result.wallets });
                      const next = result.wallets.map((item) => ({ ...item, mnemonic: "" }));
                      setWallets(next);
                      setWalletsBase(JSON.stringify(next));
                      showToast(copy.saved, "success");
                    } catch (error: unknown) {
                      showToast(apiErrorMessage(error, copy.saveFailed, partnerErrors), "error");
                      throw error;
                    }
                  }
                : undefined
            }
          />
          <TelegramAccountsCard
            copy={copy.telegramAccounts}
            accounts={accounts}
            onChange={setAccounts}
            onReload={
              opsMode
                ? async () => {
                    const data = await fetchOpsSettings();
                    rememberOpsSettings(data);
                    const next = (data.accounts || []).map((account) => toTelegramAccount(account));
                    setAccounts(next);
                    setAccountsBase(JSON.stringify(next));
                  }
                : undefined
            }
            onCommit={
              opsMode
                ? async () => {
                    try {
                      const data = await fetchOpsSettings();
                      rememberOpsSettings(data);
                      const next = (data.accounts || []).map((account) => toTelegramAccount(account));
                      setAccounts(next);
                      setAccountsBase(JSON.stringify(next));
                      showToast(copy.saved, "success");
                    } catch (error: unknown) {
                      showToast(apiErrorMessage(error, copy.saveFailed, partnerErrors), "error");
                      throw error;
                    }
                  }
                : undefined
            }
            onRemove={
              opsMode
                ? async (account) => {
                    try {
                      const result = await removeOpsAccount(account.id);
                      patchRememberedOpsSettings({ accounts: result.accounts });
                      const next = result.accounts.map((item) => toTelegramAccount(item));
                      setAccounts(next);
                      setAccountsBase(JSON.stringify(next));
                      showToast(copy.saved, "success");
                    } catch (error: unknown) {
                      showToast(apiErrorMessage(error, copy.saveFailed, partnerErrors), "error");
                      throw error;
                    }
                  }
                : undefined
            }
            live={
              opsMode
                ? {
                    sendCode: async (phone, roles) => {
                      const result = await opsTelegramCode(phone, roles);
                      return Boolean(result.already_authorized);
                    },
                    confirmCode: async (phone, code, roles) => {
                      const result = await opsTelegramConfirm(phone, code, roles);
                      return result.password_required;
                    },
                    confirmPassword: async (phone, password, roles) => {
                      await opsTelegramPassword(phone, password, roles);
                    },
                    check: (id) => opsTelegramCheck(id),
                    logout: async (id) => {
                      await opsTelegramLogout(id);
                    },
                    fragmentLogin: (id) => opsFragmentLogin(id),
                    fragmentCheck: (id) => opsFragmentCheck(id),
                    fragmentLogout: (id) => opsFragmentLogout(id),
                    monitor: (id, enabled) => opsMonitor(id, enabled),
                  }
                : undefined
            }
          />
          </div>
        </div>
        <div className="flex justify-end max-sm:block">
          <Button
            type="button"
            variant="accent"
            className="h-10 w-full rounded-full px-4 text-sm sm:w-fit"
            disabled={!settingsDirty || settingsBusy}
            loading={settingsBusy}
            onClick={() => setSaveSignal((value) => value + 1)}
          >
            {copy.save}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <form
        method="post"
        onSubmit={(event) => void onSave(event)}
        className="grid min-w-0 items-start gap-4 sm:grid-cols-2"
      >
        <div className="flex min-w-0 flex-col gap-4">
          <GeneralCard
            copy={copy}
            name={name}
            username={username}
            description={description}
            tokenInputId={tokenInputId}
            tokenInputRef={tokenInputRef}
            tokenEditing={tokenEditing}
            tokenVisible={tokenVisible}
            tokenFieldValue={tokenFieldValue}
            hasToken={hasToken}
            onName={setName}
            onDescription={setDescription}
            onTokenDraft={setTokenDraft}
            onStartTokenEdit={startTokenEdit}
            onCancelTokenEdit={cancelTokenEdit}
            onToggleToken={() => void onRevealToggle()}
            onCopyUsername={() => void copyUsername()}
            onCopyToken={() => void copyToken()}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {hideWelcome ? null : <WelcomeCard copy={copy} value={welcome} />}
          <IntegrationsCard
            copy={copy}
            hasPayment={marketSetup.has_payment_method}
            hasNotify={Boolean(
              marketSetup.notify_telegram_id ?? marketSetup.notify_telegram.trim(),
            )}
            hasDelivery
            hideDelivery={hideDelivery}
            onOpenPayments={() => setPaymentsOpen(true)}
            onOpenNotifications={() => setNotifyOpen(true)}
            onOpenDelivery={() => setDeliveryOpen(true)}
          />
          <div className="flex justify-end max-sm:block">
            <Button
              type="submit"
              variant="accent"
              className="h-10 w-full rounded-full px-4 text-sm sm:w-fit"
              disabled={!dirty}
              loading={saving}
            >
              {copy.save}
            </Button>
          </div>
        </div>
      </form>

      <PaymentMethodModal
        open={paymentsOpen}
        mode="settings"
        copy={copy.paymentsModal}
        initial={marketSetup.payment_method}
        submitting={savingPayment}
        onSave={onSavePayment}
        onClose={() => {
          if (!savingPayment) setPaymentsOpen(false);
        }}
      />

      <NotifyTelegramModal
        open={notifyOpen}
        copy={copy.notificationsModal}
        initialUsername={marketSetup.notify_telegram}
        botUsername={botUsername}
        onSaved={(next) => {
          syncMarketSetup({
            ...marketSetup,
            notify_telegram: next.notify_telegram,
            notify_telegram_id: next.notify_telegram_id ?? null,
          });
          const disconnected =
            !next.notify_telegram?.trim() && (next.notify_telegram_id == null);
          showToast(
            disconnected
              ? copy.notificationsModal.disconnected
              : copy.notificationsModal.saved,
            "success",
          );
        }}
        onClose={() => setNotifyOpen(false)}
      />

      {hideDelivery ? null : (
        <DeliverySettingsModal
          open={deliveryOpen}
          copy={copy.deliveryModal}
          initial={marketSetup.delivery ?? { free: true, price: "0" }}
          submitting={savingDelivery}
          onSave={onSaveDelivery}
          onClose={() => {
            if (!savingDelivery) setDeliveryOpen(false);
          }}
        />
      )}
    </>
  );
}

function GeneralCard({
  copy,
  name,
  username,
  description,
  tokenInputId,
  tokenInputRef,
  tokenEditing,
  tokenVisible,
  tokenFieldValue,
  hasToken,
  onName,
  onDescription,
  onTokenDraft,
  onStartTokenEdit,
  onCancelTokenEdit,
  onToggleToken,
  onCopyUsername,
  onCopyToken,
}: {
  copy: BotSettingsCopy;
  name: string;
  username: string;
  description: string;
  tokenInputId: string;
  tokenInputRef: React.RefObject<HTMLInputElement | null>;
  tokenEditing: boolean;
  tokenVisible: boolean;
  tokenFieldValue: string;
  hasToken: boolean;
  onName: (v: string) => void;
  onDescription: (v: string) => void;
  onTokenDraft: (v: string) => void;
  onStartTokenEdit: () => void;
  onCancelTokenEdit: () => void;
  onToggleToken: () => void;
  onCopyUsername: () => void;
  onCopyToken: () => void;
}) {
  const usernameDisplay = username.replace(/^@+/, "").trim();
  return (
    <section className="min-w-0 rounded-2xl bg-surface p-4 sm:p-5">
      <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">
        {copy.general.title}
      </h2>

      <div className="min-w-0 space-y-3">
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-muted">
              {copy.general.name}
            </span>
            <input
              type="text"
              value={name}
              autoComplete="off"
              onChange={(e) => onName(e.target.value)}
              className={fieldClass}
            />
          </label>
          <div className="block space-y-1.5">
            <span className="text-xs font-medium text-muted">
              {copy.general.username}
            </span>
            <div className="relative">
              <input
                type="text"
                readOnly
                tabIndex={-1}
                value={usernameDisplay || ""}
                className={cn(fieldClass, "cursor-default pr-11")}
                onFocus={(e) => e.currentTarget.blur()}
                aria-label={copy.general.username}
              />
              <button
                type="button"
                className="absolute inset-y-0 right-1.5 my-auto inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:text-ink disabled:opacity-40"
                aria-label={copy.general.copyUsername}
                disabled={!usernameDisplay}
                onClick={onCopyUsername}
              >
                <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-muted">
            {copy.general.description}
          </span>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => onDescription(e.target.value)}
            className={cn(fieldClass, "resize-none")}
          />
        </label>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={tokenInputId}
              className="text-xs font-medium text-muted"
            >
              {copy.general.token}
            </label>
            <a
              href="https://t.me/BotFather"
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 text-xs font-semibold text-accent transition-opacity hover:opacity-80"
            >
              {copy.getToken}
            </a>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-1 rounded-2xl bg-inset py-1.5 pl-2 pr-1.5">
              <input
                id={tokenInputId}
                ref={tokenInputRef}
                type={
                  tokenEditing && !tokenVisible ? "password" : "text"
                }
                value={tokenFieldValue}
                readOnly={hasToken ? !tokenEditing : false}
                autoComplete="new-password"
                placeholder={tokenEditing ? copy.tokenPlaceholder : undefined}
                onChange={(e) => {
                  if (!tokenEditing) return;
                  onTokenDraft(e.target.value);
                }}
                className="min-w-0 flex-1 bg-transparent px-1.5 py-1.5 text-sm tabular-nums tracking-wider text-ink outline-none placeholder:tracking-normal placeholder:text-muted"
              />
              {!tokenEditing && hasToken ? (
                <button
                  type="button"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:text-ink"
                  aria-label={copy.general.copyToken}
                  onClick={onCopyToken}
                >
                  <Copy className="h-4 w-4" strokeWidth={1.75} />
                </button>
              ) : null}
              {hasToken ? (
                <button
                  type="button"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:text-ink"
                  aria-label={
                    tokenVisible ? copy.general.hideToken : copy.general.showToken
                  }
                  onClick={onToggleToken}
                >
                  {tokenVisible ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              ) : null}
            </div>
            {hasToken ? (
              <button
                type="button"
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-inset px-3 text-xs font-semibold text-ink transition-colors hover:opacity-90"
                onClick={tokenEditing ? onCancelTokenEdit : onStartTokenEdit}
              >
                {tokenEditing ? copy.cancelToken : copy.changeToken}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

function WelcomeCard({
  copy,
  value,
}: {
  copy: BotSettingsCopy;
  value: string;
}) {
  return (
    <section className="min-w-0 rounded-2xl bg-surface p-4 sm:p-5">
      <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">
        {copy.welcome.title}
      </h2>
      <div
        className={cn(
          fieldClass,
          "min-h-[10rem] break-words whitespace-pre-wrap opacity-80 [overflow-wrap:anywhere]",
        )}
      >
        {value.trim() || "—"}
      </div>
    </section>
  );
}

function IntegrationsCard({
  copy,
  hasPayment,
  hasNotify,
  hasDelivery,
  hideDelivery = false,
  onOpenPayments,
  onOpenNotifications,
  onOpenDelivery,
}: {
  copy: BotSettingsCopy;
  hasPayment: boolean;
  hasNotify: boolean;
  hasDelivery: boolean;
  hideDelivery?: boolean;
  onOpenPayments: () => void;
  onOpenNotifications: () => void;
  onOpenDelivery: () => void;
}) {
  const items = hideDelivery
    ? copy.integrations.items.filter((item) => item.id !== "delivery")
    : copy.integrations.items;
  return (
    <section className="min-w-0 rounded-2xl bg-surface p-4 sm:p-5">
      <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">
        {copy.integrations.title}
      </h2>
      <ul className="min-w-0 space-y-2">
        {items.map((item) => {
          const Icon =
            item.id === "payments"
              ? CreditCard
              : item.id === "notifications"
                ? Bell
                : Truck;
          const connected =
            item.id === "payments"
              ? hasPayment
              : item.id === "notifications"
                ? hasNotify
                : hasDelivery;
          const onOpen =
            item.id === "payments"
              ? onOpenPayments
              : item.id === "notifications"
                ? onOpenNotifications
                : onOpenDelivery;
          return (
            <li key={item.id} className="min-w-0">
              <button
                type="button"
                className="flex w-full min-w-0 items-center gap-2.5 rounded-2xl bg-inset px-3 py-3 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--inset)_80%,var(--accent))]"
                aria-label={`${item.label}, ${copy.integrations.open}`}
                onClick={onOpen}
              >
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-ink">
                  <Icon
                    className="h-4 w-4"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                </span>
                <span className="min-w-0 flex-1 text-sm font-medium text-ink">
                  {item.label}
                </span>
                <span
                  className={cn(
                    "inline-flex shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                    connected
                      ? "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success"
                      : "bg-surface text-muted",
                  )}
                >
                  {connected
                    ? copy.integrations.connected
                    : copy.integrations.notConnected}
                </span>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-muted"
                  strokeWidth={1.75}
                  aria-hidden
                />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
