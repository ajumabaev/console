"use client";

import { useEffect, useRef, useState } from "react";

import { useAuth } from "@/market/components/auth/auth-provider";
import { useLocaleContext } from "@/market/components/locale-provider";
import { DRAWER_LEAVE_MS } from "@/market/components/drawers/side-drawer";
import { SettingsOverlay } from "@/market/components/profile/settings-overlay";
import { Button } from "@/market/components/ui/button";
import { ClientApiError } from "@/market/lib/api";
import { cn } from "@/market/lib/cn";
import { useFocusFirstField } from "@/market/lib/focus-first";
import { dictionaries, type Locale } from "@/market/lib/i18n";
import { AUTH_BUSY_MIN_MS, withMinDelay } from "@/market/lib/min-delay";
import { useClientLocale } from "@/market/lib/use-client-locale";

export type PreferenceKind = "language";

const LOCALES: Locale[] = ["en", "ru", "uz"];

function localeOptionLabel(t: Record<string, string>, value: Locale) {
  if (value === "en") return t.languageOptionEn;
  if (value === "ru") return t.languageOptionRu;
  return t.languageOptionUz;
}

export function SettingsPreferenceDrawer({
  kind,
  open,
  onClose,
}: {
  kind: PreferenceKind | null;
  open: boolean;
  onClose: () => void;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const { setLocale } = useLocaleContext();
  const { updateProfile } = useAuth();
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [activeKind, setActiveKind] = useState<PreferenceKind | null>(kind);

  useEffect(() => {
    if (kind) {
      setActiveKind(kind);
      return;
    }
    const timer = window.setTimeout(() => setActiveKind(null), DRAWER_LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [kind]);

  const viewKind = kind || activeKind;
  const current = locale;

  useEffect(() => {
    if (!open || !kind) return;
    setDraft(current);
    setBusy(false);
    setError("");
  }, [open, kind, current]);

  const title = viewKind === "language" ? t.settingsLanguage || "Language" : "";
  const options = LOCALES.map((value) => ({ value, label: localeOptionLabel(t, value) }));

  const unchanged = draft === current;
  const panelRef = useRef<HTMLDivElement>(null);
  useFocusFirstField(panelRef, open && Boolean(viewKind) && !busy, viewKind);

  const onContinue = async () => {
    if (!kind || unchanged || !draft) return;
    setBusy(true);
    setError("");
    try {
      await withMinDelay(AUTH_BUSY_MIN_MS, async () => {
        await updateProfile({ locale: draft });
        setLocale(draft as Locale);
      });
      onClose();
    } catch (err) {
      if (err instanceof ClientApiError && err.code === "NETWORK_OFFLINE") setError(t.networkOffline);
      else setError(t.profileSaveError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SettingsOverlay open={open} title={title} onClose={onClose}>
      {viewKind ? (
        <div ref={panelRef} className="flex min-h-full flex-col">
          <div role="radiogroup" aria-label={title} className="divide-y divide-ink/10">
            {options.map((option) => {
              const active = draft === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className="flex w-full items-center justify-between gap-6 bg-transparent py-5 text-left text-ink sm:py-6"
                  onClick={() => {
                    setError("");
                    setDraft(option.value);
                  }}
                >
                  <span className="font-sans text-[13px] font-normal tracking-body">{option.label}</span>
                  <span
                    className={cn(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                      active ? "border-gold bg-gold" : "border-ink/[0.07] bg-surface",
                    )}
                    aria-hidden
                  >
                    {active ? <span className="h-2 w-2 rounded-full bg-[var(--on-gold)]" /> : null}
                  </span>
                </button>
              );
            })}
          </div>
          {error ? (
            <p className="mt-6 font-sans text-[13px] font-normal tracking-body text-[var(--danger)]">{error}</p>
          ) : null}
          <div className="mt-auto pt-10">
            <Button
              type="button"
              className="w-full"
              loading={busy}
              disabled={unchanged || !open}
              onClick={() => void onContinue()}
            >
              {t.authContinue}
            </Button>
          </div>
        </div>
      ) : null}
    </SettingsOverlay>
  );
}
