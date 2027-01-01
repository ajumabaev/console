"use client";

import { ExternalLink, Info, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { ProfileAvatar } from "@/components/dashboard/profile-avatar";
import { Button } from "@/components/ui/button";
import { showToast } from "@/components/toast/toast-provider";
import { getPartnerCopy } from "@/content/partner";
import { apiErrorMessage } from "@/lib/api-error-message";
import { DEFAULT_LOCALE, getLocaleFromPathname } from "@/lib/locale";
import { patchStoreNotify, verifyStoreNotify } from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import { useDashboardLayer } from "@/lib/dashboard-layer";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { fetchOpsBots, OPS_BOTS_KEY, type OpsBotCard } from "@/lib/ops-api";

export type NotifyTelegramModalCopy = {
  title: string;
  username: string;
  startBotHint: string;
  openBot: string;
  chooseBot?: string;
  chooseOpen?: string;
  check: string;
  checkOk: string;
  checkFail: string;
  save: string;
  cancel: string;
  usernameRequired: string;
  usernameInvalid: string;
  saveFailed: string;
};

/** Telegram username: 5–32 chars, starts with a letter, [A-Za-z0-9_]. */
export function isValidTelegramUsername(value: string): boolean {
  const cleaned = value.trim().replace(/^@/, "");
  return /^[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(cleaned);
}

export function sanitizeTelegramUsername(value: string): string {
  return value.replace(/^@/, "").replace(/[^a-zA-Z0-9_]/g, "").slice(0, 32);
}

type NotifyTelegramModalProps = {
  open: boolean;
  copy: NotifyTelegramModalCopy;
  initialUsername: string;
  botUsername: string;
  /** Open a picker for the StarPay and Bitz bots instead of one link. */
  chooseBots?: boolean;
  submitting?: boolean;
  onSaved: (result: {
    notify_telegram: string;
    notify_telegram_id?: number | null;
  }) => void;
  onClose: () => void;
  /** Render the form as a page card instead of a dialog. */
  embedded?: boolean;
  /** Hide the card's own save button. Parent saves through `submitSignal`. */
  hideSave?: boolean;
  submitSignal?: number;
  onState?: (state: { dirty: boolean; busy: boolean }) => void;
  persist?: (username: string) => Promise<{
    notify_telegram: string;
    notify_telegram_id?: number | null;
  }>;
  checkRemote?: (username: string) => Promise<{
    notify_telegram: string;
    notify_telegram_id?: number | null;
  }>;
};

const fieldClass =
  "min-h-11 min-w-0 flex-1 rounded-full border border-transparent bg-inset px-4 py-2.5 text-sm text-ink outline-none transition-[box-shadow,border-color] focus-visible:ring-2 focus-visible:ring-accent/40";

function telegramBotHref(username: string): string | null {
  const cleaned = username.trim().replace(/^@/, "");
  if (!cleaned) return null;
  return `https://t.me/${cleaned}`;
}

function apiDetail(error: unknown, fallback: string): string {
  const locale = getLocaleFromPathname(window.location.pathname) ?? DEFAULT_LOCALE;
  return apiErrorMessage(error, fallback, getPartnerCopy(locale).errors);
}

export function NotifyTelegramModal({
  open,
  copy,
  initialUsername,
  botUsername,
  chooseBots = false,
  submitting: submittingProp = false,
  onSaved,
  onClose,
  embedded = false,
  hideSave = false,
  submitSignal = 0,
  onState,
  persist,
  checkRemote,
}: NotifyTelegramModalProps) {
  const shown = embedded || open;
  const titleId = useId();
  const [username, setUsername] = useState("");
  const [baseline, setBaseline] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerTitleId = useId();
  const botsQuery = useCachedQuery(
    chooseBots ? OPS_BOTS_KEY : null,
    async () => (await fetchOpsBots()).bots,
    { bypassStoreGate: true, staleMs: 10 * 60_000 },
  );
  const bots = botsQuery.data ?? null;

  useEffect(() => {
    for (const bot of bots ?? []) {
      if (!bot.photo) continue;
      const img = new Image();
      img.src = bot.photo;
    }
  }, [bots]);

  useDashboardLayer(shown && !embedded, onClose);

  useEffect(() => {
    if (!shown) return;
    const next = (initialUsername || "").replace(/^@/, "");
    setUsername(next);
    setBaseline(next);
    setError(null);
    setSaving(false);
    setChecking(false);
  }, [shown, initialUsername]);

  useEffect(() => {
    if (!shown || embedded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving && !checking && !submittingProp) {
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [shown, embedded, saving, checking, submittingProp, onClose]);

  const busy = saving || checking || submittingProp;
  const dirty = username !== baseline;
  const onStateRef = useRef(onState);
  onStateRef.current = onState;
  const seenSignal = useRef(submitSignal);
  const onSaveRef = useRef<() => void>(() => {});

  useEffect(() => {
    onStateRef.current?.({ dirty, busy });
  }, [dirty, busy]);

  useEffect(() => {
    if (!hideSave || submitSignal === seenSignal.current) return;
    seenSignal.current = submitSignal;
    onSaveRef.current();
  }, [hideSave, submitSignal]);

  if (!shown) return null;

  const botHref = telegramBotHref(botUsername);

  const validateUsername = (): string | null => {
    const value = username.trim().replace(/^@/, "");
    if (!value) return copy.usernameRequired;
    if (!isValidTelegramUsername(value)) return copy.usernameInvalid;
    return null;
  };

  const onCheck = async () => {
    const invalid = validateUsername();
    if (invalid) {
      setError(invalid);
      showToast(invalid, "error");
      return;
    }
    const value = username.trim().replace(/^@/, "");
    setChecking(true);
    setError(null);
    try {
      const res = checkRemote
        ? await checkRemote(value)
        : await verifyStoreNotify({ notify_telegram: value });
      if (res.notify_telegram) {
        setUsername(res.notify_telegram.replace(/^@/, ""));
      }
      showToast(copy.checkOk, "success");
    } catch (err: unknown) {
      showToast(apiDetail(err, copy.checkFail), "error");
    } finally {
      setChecking(false);
    }
  };

  const applyNotifyPatch = async (raw: string) => {
    setSaving(true);
    setError(null);
    try {
      const next = persist
        ? await persist(raw)
        : await patchStoreNotify({ notify_telegram: raw });
      const cleaned = (next.notify_telegram || "").replace(/^@/, "");
      setBaseline(cleaned);
      setUsername(cleaned);
      onSaved({
        notify_telegram: next.notify_telegram,
        notify_telegram_id: next.notify_telegram_id ?? null,
      });
      onClose();
    } catch (err: unknown) {
      showToast(apiDetail(err, copy.saveFailed), "error");
    } finally {
      setSaving(false);
    }
  };

  const onSave = async () => {
    if (!dirty || busy) return;
    const value = username.trim().replace(/^@/, "");
    if (!value) {
      await applyNotifyPatch("");
      return;
    }
    const invalid = validateUsername();
    if (invalid) {
      setError(invalid);
      showToast(invalid, "error");
      return;
    }
    await applyNotifyPatch(value);
  };
  onSaveRef.current = () => {
    void onSave();
  };

  return (
    <>
    <div
      className={
        embedded
          ? "flex min-w-0 flex-col rounded-2xl bg-surface p-4 sm:p-5"
          : "fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4"
      }
    >
      {embedded ? null : (
        <button
          type="button"
          className="absolute inset-0 bg-black/55"
          aria-label={copy.cancel}
          disabled={busy}
          onClick={() => {
            if (!busy) onClose();
          }}
        />
      )}
      <div
        role={embedded ? undefined : "dialog"}
        aria-modal={embedded ? undefined : true}
        aria-labelledby={titleId}
        className={
          embedded
            ? "flex flex-col"
            : "relative z-10 flex w-full max-h-[min(92dvh,32rem)] max-w-lg flex-col overflow-hidden rounded-t-2xl bg-surface sm:rounded-2xl"
        }
      >
        <div
          className={
            embedded
              ? "mb-4"
              : "flex shrink-0 items-start justify-between gap-3 px-4 pt-4 pb-2 sm:px-5 sm:pt-5"
          }
        >
          <h2
            id={titleId}
            className={
              embedded
                ? "text-sm font-semibold text-ink sm:text-base"
                : "font-display text-lg font-semibold tracking-tight text-ink sm:text-xl"
            }
          >
            {copy.title}
          </h2>
          {embedded ? null : (
            <button
              type="button"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink disabled:opacity-50"
              aria-label={copy.cancel}
              disabled={busy}
              onClick={onClose}
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          )}
        </div>

        <div
          className={
            embedded
              ? "space-y-3.5"
              : "min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5"
          }
        >
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-muted">{copy.username}</span>
            <div className="flex items-center gap-2">
              <input
                className={cn(fieldClass, error && "ring-2 ring-danger")}
                value={username}
                onChange={(e) => {
                  setUsername(sanitizeTelegramUsername(e.target.value));
                  setError(null);
                }}
                disabled={busy}
                maxLength={32}
                autoComplete="off"
                aria-label={copy.username}
                aria-invalid={Boolean(error)}
              />
              <Button
                type="button"
                variant="outline"
                className="h-11 shrink-0 rounded-full px-4 text-sm font-semibold"
                loading={checking}
                disabled={busy}
                onClick={() => void onCheck()}
              >
                {copy.check}
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl bg-inset p-3 sm:flex-row sm:items-center sm:gap-3 sm:px-3.5 sm:py-3">
            <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-ink">
                <Info className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <p className="min-w-0 flex-1 text-sm leading-relaxed text-muted">
                {copy.startBotHint}
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              className="h-10 w-full shrink-0 rounded-full px-3.5 text-sm font-semibold sm:w-auto"
              disabled={busy || (!chooseBots && !botHref)}
              onClick={() => {
                if (chooseBots) {
                  setPickerOpen(true);
                  return;
                }
                if (!botHref) return;
                window.open(botHref, "_blank", "noopener,noreferrer");
              }}
            >
              <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
              {copy.openBot}
            </Button>
          </div>
        </div>

        {hideSave ? null : (
        <div
          className={
            embedded
              ? "mt-4 flex justify-end max-sm:block"
              : "flex shrink-0 flex-col-reverse gap-2 px-4 pb-4 pt-2 sm:flex-row sm:justify-end sm:px-5 sm:pb-5"
          }
        >
          {embedded ? null : (
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-full px-4 text-sm font-semibold sm:min-w-[7rem]"
              disabled={busy}
              onClick={onClose}
            >
              {copy.cancel}
            </Button>
          )}
          <Button
            type="button"
            variant="accent"
            className={cn(
              "h-11 rounded-full px-4 text-sm font-semibold sm:min-w-[7rem]",
              embedded && "w-full sm:w-fit",
            )}
            loading={saving}
            disabled={busy || !dirty}
            onClick={() => void onSave()}
          >
            {copy.save}
          </Button>
        </div>
        )}
      </div>
    </div>
    {pickerOpen ? (
      <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4">
        <button
          type="button"
          className="absolute inset-0 bg-black/55"
          aria-label={copy.cancel}
          onClick={() => setPickerOpen(false)}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={pickerTitleId}
          className="relative z-10 flex w-full max-w-md flex-col rounded-t-2xl bg-surface p-4 sm:rounded-2xl sm:p-5"
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2 id={pickerTitleId} className="text-base font-semibold tracking-tight text-ink">
              {copy.chooseBot || "Выберите бота"}
            </h2>
            <button
              type="button"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
              aria-label={copy.cancel}
              onClick={() => setPickerOpen(false)}
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
          <div className="flex flex-col gap-2">
            {(bots ?? [{ project: "starpay" }, { project: "bitz" }]).map((bot) => {
              const ready = "username" in bot;
              const name = ready
                ? [bot.first_name, bot.last_name].filter(Boolean).join(" ")
                : "";
              const href = ready && bot.username ? `https://t.me/${bot.username.replace(/^@/, "")}` : "";
              return (
                <div
                  key={bot.project}
                  className="flex items-center gap-3 rounded-2xl bg-inset px-3 py-3"
                >
                  <ProfileAvatar
                    src={ready && bot.photo ? bot.photo : null}
                    className="h-10 w-10"
                    iconClassName="h-5 w-5"
                  />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                    {name || "—"}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    className="h-10 shrink-0 rounded-full px-3.5 text-sm font-semibold"
                    disabled={!href}
                    onClick={() => {
                      if (!href) return;
                      window.open(href, "_blank", "noopener,noreferrer");
                    }}
                  >
                    <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
                    {copy.chooseOpen || "Открыть"}
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    ) : null}
    </>
  );
}
