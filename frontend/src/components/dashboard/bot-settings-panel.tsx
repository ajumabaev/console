"use client";

import {
  Bell,
  ChevronRight,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  Truck,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import {
  DeliverySettingsModal,
  type DeliverySettingsPayload,
} from "@/components/dashboard/delivery-settings-modal";
import { NotifyTelegramModal } from "@/components/dashboard/notify-telegram-modal";
import {
  PaymentMethodModal,
  type PaymentMethodPayload,
} from "@/components/dashboard/payment-method-modal";
import { Button } from "@/components/ui/button";
import { showToast } from "@/components/toast/toast-provider";
import {
  getBotSettingsCopy,
  type BotSettingsCopy,
} from "@/content/dashboard/bot-settings";
import { apiErrorMessage } from "@/lib/api-error-message";
import { shouldWarnTelegramProfilePartial } from "@/lib/bot-telegram";
import {
  fetchMeShell,
  patchBot,
  putPaymentMethod,
  putStoreDelivery,
  revealBotToken,
} from "@/lib/api-queries";
import { cn } from "@/lib/cn";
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
}: BotSettingsPanelProps) {
  const copy = useMemo(() => getBotSettingsCopy(locale), [locale]);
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
    if (!meShell?.market_setup) return;
    const next = meShell.market_setup;
    setMarketSetup({
      ...next,
      delivery: next.delivery ?? { free: true, price: "0" },
    });
  }, [meShell]);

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
          <WelcomeCard copy={copy} value={welcome} />
          <IntegrationsCard
            copy={copy}
            hasPayment={marketSetup.has_payment_method}
            hasNotify={Boolean(
              marketSetup.notify_telegram_id ?? marketSetup.notify_telegram.trim(),
            )}
            hasDelivery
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
  onOpenPayments,
  onOpenNotifications,
  onOpenDelivery,
}: {
  copy: BotSettingsCopy;
  hasPayment: boolean;
  hasNotify: boolean;
  hasDelivery: boolean;
  onOpenPayments: () => void;
  onOpenNotifications: () => void;
  onOpenDelivery: () => void;
}) {
  return (
    <section className="min-w-0 rounded-2xl bg-surface p-4 sm:p-5">
      <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">
        {copy.integrations.title}
      </h2>
      <ul className="min-w-0 space-y-2">
        {copy.integrations.items.map((item) => {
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
