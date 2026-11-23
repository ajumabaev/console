"use client";

import { ExternalLink, Info, X } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { showToast } from "@/components/toast/toast-provider";
import { apiErrorMessage } from "@/lib/api-error-message";
import { patchStoreNotify, verifyStoreNotify } from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import { useDashboardLayer } from "@/lib/dashboard-layer";

export type NotifyTelegramModalCopy = {
  title: string;
  username: string;
  startBotHint: string;
  openBot: string;
  check: string;
  checkOk: string;
  checkFail: string;
  save: string;
  cancel: string;
  usernameRequired: string;
  usernameInvalid: string;
  saveFailed: string;
  disconnect: string;
  disconnected: string;
  changeHint: string;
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
  submitting?: boolean;
  onSaved: (result: {
    notify_telegram: string;
    notify_telegram_id?: number | null;
  }) => void;
  onClose: () => void;
};

const fieldClass =
  "min-h-11 min-w-0 flex-1 rounded-full border border-transparent bg-inset px-4 py-2.5 text-sm text-ink outline-none transition-[box-shadow,border-color] focus-visible:ring-2 focus-visible:ring-accent/40";

function telegramBotHref(username: string): string | null {
  const cleaned = username.trim().replace(/^@/, "");
  if (!cleaned) return null;
  return `https://t.me/${cleaned}`;
}

function apiDetail(error: unknown, fallback: string): string {
  return apiErrorMessage(error, fallback);
}

export function NotifyTelegramModal({
  open,
  copy,
  initialUsername,
  botUsername,
  submitting: submittingProp = false,
  onSaved,
  onClose,
}: NotifyTelegramModalProps) {
  const titleId = useId();
  const [username, setUsername] = useState("");
  const [baseline, setBaseline] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);

  useDashboardLayer(open, onClose);

  useEffect(() => {
    if (!open) return;
    const next = (initialUsername || "").replace(/^@/, "");
    setUsername(next);
    setBaseline(next);
    setError(null);
    setSaving(false);
    setChecking(false);
  }, [open, initialUsername]);

  useEffect(() => {
    if (!open) return;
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
  }, [open, saving, checking, submittingProp, onClose]);

  if (!open) return null;

  const busy = saving || checking || submittingProp;
  const dirty = username !== baseline;
  const connected = Boolean(baseline.trim());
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
      const res = await verifyStoreNotify({ notify_telegram: value });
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
      const next = await patchStoreNotify({ notify_telegram: raw });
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

  const onDisconnect = async () => {
    if (busy) return;
    await applyNotifyPatch("");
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

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/55"
        aria-label={copy.cancel}
        disabled={busy}
        onClick={() => {
          if (!busy) onClose();
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex w-full max-h-[min(92dvh,32rem)] max-w-lg flex-col overflow-hidden rounded-t-2xl bg-surface sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 px-4 pt-4 pb-2 sm:px-5 sm:pt-5">
          <h2
            id={titleId}
            className="font-display text-lg font-semibold tracking-tight text-ink sm:text-xl"
          >
            {copy.title}
          </h2>
          <button
            type="button"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink disabled:opacity-50"
            aria-label={copy.cancel}
            disabled={busy}
            onClick={onClose}
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5">
          <div className="space-y-1.5">
            <span className="text-sm font-medium text-ink">{copy.username}</span>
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

          <p className="text-sm leading-relaxed text-muted">{copy.changeHint}</p>

          <div className="flex flex-col gap-3 rounded-2xl bg-inset p-3 sm:flex-row sm:items-center sm:gap-3 sm:px-3.5 sm:py-3">
            <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black text-muted">
                <Info className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <p className="min-w-0 flex-1 text-sm leading-relaxed text-muted">
                {copy.startBotHint}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              className="h-10 w-full shrink-0 rounded-full !bg-black px-3.5 text-sm font-semibold text-ink hover:!bg-black/90 sm:w-auto"
              disabled={busy || !botHref}
              onClick={() => {
                if (!botHref) return;
                window.open(botHref, "_blank", "noopener,noreferrer");
              }}
            >
              <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
              {copy.openBot}
            </Button>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2 px-4 pb-4 pt-2 sm:px-5 sm:pb-5">
          {connected ? (
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full rounded-full border-danger/40 px-4 text-sm font-semibold text-danger hover:bg-danger/5 sm:mr-auto sm:w-auto"
              disabled={busy}
              loading={saving}
              onClick={() => void onDisconnect()}
            >
              {copy.disconnect}
            </Button>
          ) : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-full px-4 text-sm font-semibold sm:min-w-[7rem]"
              disabled={busy}
              onClick={onClose}
            >
              {copy.cancel}
            </Button>
            <Button
              type="button"
              variant="accent"
              className="h-11 rounded-full px-4 text-sm font-semibold sm:min-w-[7rem]"
              loading={saving}
              disabled={busy || !dirty}
              onClick={() => void onSave()}
            >
              {copy.save}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
