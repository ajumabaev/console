"use client";

import { X } from "lucide-react";
import { useEffect, useId, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/password-field";
import { showToast } from "@/components/toast/toast-provider";
import type { SettingsPageCopy } from "@/content/dashboard/settings";
import { ApiError } from "@/lib/api-client";
import { apiErrorMessage } from "@/lib/api-error-message";
import { changePassword } from "@/lib/api-queries";
import { useDashboardLayer } from "@/lib/dashboard-layer";

type ChangePasswordModalProps = {
  open: boolean;
  onClose: () => void;
  copy: SettingsPageCopy["changePasswordModal"];
};

export function ChangePasswordModal({
  open,
  onClose,
  copy,
}: ChangePasswordModalProps) {
  const titleId = useId();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [currentError, setCurrentError] = useState<string>();
  const [nextError, setNextError] = useState<string>();
  const [confirmError, setConfirmError] = useState<string>();
  const [pending, setPending] = useState(false);

  useDashboardLayer(open, onClose);

  useEffect(() => {
    if (!open) return;
    setCurrent("");
    setNext("");
    setConfirm("");
    setCurrentError(undefined);
    setNextError(undefined);
    setConfirmError(undefined);
    setPending(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !pending) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose, pending]);

  if (!open) return null;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    let valid = true;

    if (!current.trim()) {
      setCurrentError(copy.currentRequired);
      valid = false;
    } else {
      setCurrentError(undefined);
    }

    if (!next.trim()) {
      setNextError(copy.nextRequired);
      valid = false;
    } else if (next.trim().length < 6) {
      setNextError(copy.nextShort);
      valid = false;
    } else {
      setNextError(undefined);
    }

    if (!confirm.trim()) {
      setConfirmError(copy.confirmRequired);
      valid = false;
    } else if (confirm !== next) {
      setConfirmError(copy.mismatch);
      valid = false;
    } else {
      setConfirmError(undefined);
    }

    if (!valid || pending) return;

    setPending(true);
    try {
      await changePassword({
        current_password: current.trim(),
        new_password: next.trim(),
      });
      showToast(copy.success, "success");
      onClose();
    } catch (error: unknown) {
      if (error instanceof ApiError && error.code === "INVALID_PASSWORD") {
        setCurrentError(copy.wrongCurrent);
      } else {
        showToast(apiErrorMessage(error, copy.saveFailed), "error");
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        aria-label={copy.cancel}
        disabled={pending}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 w-full max-w-md rounded-t-2xl bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink shadow-[0_16px_48px_rgb(0_0_0/0.14)] dark:shadow-[0_16px_48px_rgb(0_0_0/0.45)] sm:rounded-2xl sm:pb-5"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="font-display text-lg font-semibold tracking-tight">
            {copy.title}
          </h2>
          <button
            type="button"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
            aria-label={copy.cancel}
            disabled={pending}
            onClick={onClose}
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        <form
          className="mt-5 space-y-3"
          method="post"
          action="#"
          onSubmit={(event) => void onSubmit(event)}
        >
          <PasswordField
            id="change-password-current"
            label={copy.current}
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
            error={currentError}
            errorId="change-password-current-error"
            showLabel={copy.showPassword}
            hideLabel={copy.hidePassword}
            autoComplete="current-password"
            disabled={pending}
            tone="canvas"
            className="rounded-2xl"
          />
          <PasswordField
            id="change-password-next"
            label={copy.next}
            value={next}
            onChange={(event) => setNext(event.target.value)}
            error={nextError}
            errorId="change-password-next-error"
            showLabel={copy.showPassword}
            hideLabel={copy.hidePassword}
            autoComplete="new-password"
            disabled={pending}
            tone="canvas"
            className="rounded-2xl"
          />
          <PasswordField
            id="change-password-confirm"
            label={copy.confirm}
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            error={confirmError}
            errorId="change-password-confirm-error"
            showLabel={copy.showPassword}
            hideLabel={copy.hidePassword}
            autoComplete="new-password"
            disabled={pending}
            tone="canvas"
            className="rounded-2xl"
          />

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-full px-4 text-sm"
              disabled={pending}
              onClick={onClose}
            >
              {copy.cancel}
            </Button>
            <Button
              type="submit"
              variant="accent"
              loading={pending}
              className="h-10 rounded-full px-4 text-sm"
            >
              {copy.save}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
