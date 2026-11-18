"use client";

import {
  Bell,
  ChevronRight,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { showToast } from "@/components/toast/toast-provider";
import {
  getBotSettingsCopy,
  type BotSettingsCopy,
} from "@/content/dashboard/bot-settings";
import { ApiError } from "@/lib/api-client";
import { patchBot, revealBotToken } from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import type { BotResponse } from "@/types/api";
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
  welcomeOn: boolean;
  welcome: string;
};

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={cn(
        "relative h-7 w-12 shrink-0 rounded-full transition-colors",
        checked ? "bg-accent" : "bg-inset",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 h-6 w-6 rounded-full bg-white transition-transform",
          checked ? "left-5" : "left-0.5",
        )}
      />
    </button>
  );
}

function apiErrorDetail(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.detail.trim()) return error.detail;
    if (error.code.trim()) return error.code;
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

export function BotSettingsPanel({
  locale,
  bot,
  onSaved,
}: BotSettingsPanelProps) {
  const copy = useMemo(() => getBotSettingsCopy(locale), [locale]);
  const tokenInputRef = useRef<HTMLInputElement>(null);
  const tokenInputId = useId();

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [description, setDescription] = useState("");
  const [welcomeOn, setWelcomeOn] = useState(true);
  const [welcome, setWelcome] = useState("");
  const [baseline, setBaseline] = useState<Baseline>({
    name: "",
    description: "",
    welcomeOn: true,
    welcome: "",
  });

  const [tokenVisible, setTokenVisible] = useState(false);
  const [tokenValue, setTokenValue] = useState("");
  const [tokenEditing, setTokenEditing] = useState(false);
  const [tokenDraft, setTokenDraft] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!bot) return;
    const next: Baseline = {
      name: bot.display_name || "",
      description: bot.description || "",
      welcomeOn: bot.welcome_enabled,
      welcome: bot.welcome_message || "",
    };
    setBaseline(next);
    setName(next.name);
    setUsername(bot.username || "");
    setDescription(next.description);
    setWelcomeOn(next.welcomeOn);
    setWelcome(next.welcome);
    setTokenValue("");
    setTokenVisible(false);
    setTokenEditing(false);
    setTokenDraft("");
  }, [bot]);

  const dirty =
    name !== baseline.name ||
    description !== baseline.description ||
    welcomeOn !== baseline.welcomeOn ||
    welcome !== baseline.welcome ||
    (tokenEditing && tokenDraft.trim().length > 0);

  const masked = bot?.token_masked || copy.general.tokenMasked;
  const hasToken = Boolean(bot?.has_token);

  const startTokenEdit = () => {
    setTokenEditing(true);
    setTokenDraft("");
    setTokenVisible(false);
    window.requestAnimationFrame(() => {
      tokenInputRef.current?.focus();
    });
  };

  const cancelTokenEdit = () => {
    setTokenEditing(false);
    setTokenDraft("");
    setTokenVisible(false);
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
        welcome_enabled: welcomeOn,
        welcome_message: welcome,
        ...(tokenEditing && tokenDraft.trim()
          ? { token: tokenDraft.trim() }
          : {}),
      });
      setBaseline({
        name: next.display_name || "",
        description: next.description || "",
        welcomeOn: next.welcome_enabled,
        welcome: next.welcome_message || "",
      });
      setName(next.display_name || "");
      setUsername(next.username || "");
      setDescription(next.description || "");
      setWelcomeOn(next.welcome_enabled);
      setWelcome(next.welcome_message || "");
      setTokenValue("");
      setTokenVisible(false);
      setTokenEditing(false);
      setTokenDraft("");
      onSaved?.();
      showToast(copy.saved, "success");
      if (next.telegram?.profile_ok === false) {
        const detail =
          next.telegram.last_error_detail?.trim() || copy.profilePartial;
        showToast(detail, "warning");
      }
    } catch (error: unknown) {
      // Critical Telegram fail (webhook / getMe) → HTTP error; never success toast.
      // Token may already be saved and is_running flipped to false — refresh parent cache.
      showToast(apiErrorDetail(error, copy.saveFailed), "error");
      onSaved?.();
    } finally {
      setSaving(false);
    }
  };

  const tokenFieldValue = tokenEditing
    ? tokenDraft
    : tokenVisible
      ? tokenValue || masked
      : masked;

  return (
    <form
      method="post"
      onSubmit={(event) => void onSave(event)}
      className="grid gap-4 xl:grid-cols-2"
    >
      <div className="flex flex-col gap-4">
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
          onCopyToken={() => void copyToken()}
        />
      </div>

      <div className="flex flex-col gap-4">
        <WelcomeCard
          copy={copy}
          value={welcome}
          enabled={welcomeOn}
          onChange={setWelcome}
          onToggle={() => setWelcomeOn((v) => !v)}
        />
        <IntegrationsCard copy={copy} />
        <div className="flex justify-end">
          <Button
            type="submit"
            variant="accent"
            className="h-10 w-fit rounded-full px-4 text-sm"
            disabled={!dirty}
            loading={saving}
          >
            {copy.save}
          </Button>
        </div>
      </div>
    </form>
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
  onCopyToken: () => void;
}) {
  return (
    <section className="rounded-2xl bg-surface p-4 sm:p-5">
      <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">
        {copy.general.title}
      </h2>

      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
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
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-muted">
              {copy.general.username}
            </span>
            <input
              type="text"
              value={username}
              readOnly
              tabIndex={-1}
              autoComplete="off"
              aria-readonly="true"
              className={cn(fieldClass, "cursor-default opacity-60")}
            />
            <span className="block text-xs text-muted">
              {copy.general.usernameHint}
            </span>
          </label>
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
          <label
            htmlFor={tokenInputId}
            className="text-xs font-medium text-muted"
          >
            {copy.general.token}
          </label>
          <div className="flex items-center gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-1 rounded-2xl bg-inset py-1.5 pl-2 pr-1.5">
              <input
                id={tokenInputId}
                ref={tokenInputRef}
                type={
                  tokenEditing && !tokenVisible ? "password" : "text"
                }
                value={tokenFieldValue}
                readOnly={!tokenEditing}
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
            </div>
            <button
              type="button"
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-inset px-3 text-xs font-semibold text-ink transition-colors hover:opacity-90"
              onClick={tokenEditing ? onCancelTokenEdit : onStartTokenEdit}
            >
              {tokenEditing ? copy.cancelToken : copy.changeToken}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function WelcomeCard({
  copy,
  value,
  enabled,
  onChange,
  onToggle,
}: {
  copy: BotSettingsCopy;
  value: string;
  enabled: boolean;
  onChange: (v: string) => void;
  onToggle: () => void;
}) {
  return (
    <section className="rounded-2xl bg-surface p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink sm:text-base">
          {copy.welcome.title}
        </h2>
        <Switch
          checked={enabled}
          onChange={onToggle}
          label={copy.welcome.title}
        />
      </div>
      <textarea
        rows={7}
        value={value}
        disabled={!enabled}
        onChange={(e) => onChange(e.target.value)}
        maxLength={copy.welcome.maxLength}
        className={cn(
          fieldClass,
          "min-h-[10rem] resize-none disabled:opacity-60",
        )}
      />
      <p className="mt-3 text-left text-xs tabular-nums text-muted">
        {value.length}/{copy.welcome.maxLength}
      </p>
    </section>
  );
}

function IntegrationsCard({ copy }: { copy: BotSettingsCopy }) {
  return (
    <section className="rounded-2xl bg-surface p-4 sm:p-5">
      <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">
        {copy.integrations.title}
      </h2>
      <ul className="space-y-2">
        {copy.integrations.items.map((item) => {
          const Icon = item.id === "payments" ? CreditCard : Bell;
          return (
            <li key={item.id}>
              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-2xl bg-inset px-3 py-3 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--inset)_80%,var(--accent))]"
                aria-label={`${item.label}, ${copy.integrations.open}`}
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-surface text-ink">
                  <Icon
                    className="h-4 w-4"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                </span>
                <span className="min-w-0 flex-1 text-sm font-medium text-ink">
                  {item.label}
                </span>
                <span className="inline-flex min-h-7 items-center rounded-full bg-[color-mix(in_srgb,var(--success)_16%,transparent)] px-2.5 text-[11px] font-semibold text-success">
                  {copy.integrations.connected}
                </span>
                <ChevronRight
                  className="h-4 w-4 text-muted"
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
