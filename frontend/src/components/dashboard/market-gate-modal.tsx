"use client";

import { useEffect, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/password-field";
import type { DashboardCopy } from "@/content/dashboard/messages";
import { cn } from "@/lib/cn";
import type { MarketSetup } from "@/types/api";

type MarketGateModalProps = {
  open: boolean;
  copy: DashboardCopy["marketGate"];
  initial: MarketSetup | null;
  submitting?: boolean;
  onSubmit: (payload: {
    name: string;
    description: string;
    bot_token: string;
    bot_username: string;
    notify_telegram: string;
  }) => void | Promise<void>;
};

const fieldClass =
  "min-h-11 w-full rounded-full border border-transparent bg-inset px-4 py-2.5 text-sm text-ink outline-none transition-[box-shadow,border-color] focus-visible:ring-2 focus-visible:ring-accent/40";

export function MarketGateModal({
  open,
  copy,
  initial,
  submitting = false,
  onSubmit,
}: MarketGateModalProps) {
  const titleId = useId();
  const nameErrorId = useId();
  const notifyErrorId = useId();
  const tokenErrorId = useId();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [botToken, setBotToken] = useState("");
  const [notifyTelegram, setNotifyTelegram] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setName("");
    setDescription("");
    setBotToken("");
    setNotifyTelegram("");
    setErrors({});
  }, [open, initial]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!open) return null;

  const tokenRequired = !initial?.has_token;

  const clearError = (key: string) => {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = copy.validation.nameRequired;
    if (tokenRequired && !botToken.trim()) {
      next.bot_token = copy.validation.botTokenRequired;
    }
    if (!notifyTelegram.trim()) {
      next.notify_telegram = copy.validation.notifyTelegramRequired;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/55" aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[min(92dvh,40rem)] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-surface sm:rounded-2xl"
      >
        <div className="border-b border-border px-4 py-3.5 sm:px-5">
          <h2
            id={titleId}
            className="font-display text-lg font-semibold tracking-tight text-ink sm:text-xl"
          >
            {copy.title}
          </h2>
        </div>

        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            if (submitting || !validate()) return;
            void onSubmit({
              name: name.trim(),
              description: description.trim(),
              bot_token: botToken.trim(),
              bot_username: "",
              notify_telegram: notifyTelegram.trim().replace(/^@/, ""),
            });
          }}
        >
          <div className="space-y-3.5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-ink">{copy.storeName}</span>
              <input
                className={cn(fieldClass, errors.name && "ring-2 ring-danger/50")}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  clearError("name");
                }}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? nameErrorId : undefined}
                autoComplete="organization"
                disabled={submitting}
                maxLength={128}
              />
              {errors.name ? (
                <span id={nameErrorId} className="text-xs text-danger">
                  {errors.name}
                </span>
              ) : null}
            </label>

            <label className="block space-y-1.5">
              <span className="flex items-baseline gap-1.5 text-sm font-medium text-ink">
                {copy.description}
                <span className="text-xs font-medium text-muted">
                  {copy.descriptionOptional}
                </span>
              </span>
              <textarea
                className="min-h-[5.5rem] w-full resize-none rounded-2xl border border-transparent bg-inset px-4 py-3 text-sm text-ink outline-none transition-[box-shadow,border-color] focus-visible:ring-2 focus-visible:ring-accent/40"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={submitting}
                maxLength={200}
              />
            </label>

            <PasswordField
              id="market-gate-bot-token"
              label={copy.botToken}
              value={botToken}
              onChange={(e) => {
                setBotToken(e.target.value);
                clearError("bot_token");
              }}
              showLabel={copy.showToken}
              hideLabel={copy.hideToken}
              tone="canvas"
              disabled={submitting}
              autoComplete="off"
              error={errors.bot_token}
              errorId={tokenErrorId}
              className={cn(errors.bot_token && "ring-2 ring-danger/50")}
            />

            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-ink">
                {copy.notifyTelegram}
              </span>
              <input
                className={cn(
                  fieldClass,
                  errors.notify_telegram && "ring-2 ring-danger/50",
                )}
                value={notifyTelegram}
                onChange={(e) => {
                  setNotifyTelegram(e.target.value.replace(/^@/, ""));
                  clearError("notify_telegram");
                }}
                aria-invalid={Boolean(errors.notify_telegram)}
                aria-describedby={
                  errors.notify_telegram ? notifyErrorId : undefined
                }
                disabled={submitting}
                maxLength={64}
                autoComplete="off"
              />
              {errors.notify_telegram ? (
                <span id={notifyErrorId} className="text-xs text-danger">
                  {errors.notify_telegram}
                </span>
              ) : null}
            </label>
          </div>

          <div className="border-t border-border px-4 py-3.5 sm:px-5">
            <Button
              type="submit"
              variant="accent"
              className="h-11 w-full rounded-full text-sm font-semibold"
              loading={submitting}
              disabled={submitting}
            >
              {copy.submit}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
