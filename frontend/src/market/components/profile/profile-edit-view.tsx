"use client";

import { CaretRight } from "@phosphor-icons/react";
import { useState, type FormEvent, type ReactNode } from "react";

import { useAuth } from "@/market/components/auth/auth-provider";
import { ProfileHeading } from "@/market/components/profile/profile-heading";
import { ProfileSettingsLoading } from "@/market/components/profile/profile-route-loading";
import {
  SettingsPreferenceDrawer,
  type PreferenceKind,
} from "@/market/components/profile/settings-preference-drawer";
import {
  SettingsSecureDrawer,
  type SecureDrawerIntent,
} from "@/market/components/profile/settings-secure-drawer";
import { Button } from "@/market/components/ui/button";
import { TextField } from "@/market/components/ui/text-field";
import { ClientApiError } from "@/market/lib/api";
import { cn } from "@/market/lib/cn";
import { dictionaries, type Locale } from "@/market/lib/i18n";
import { maskEmail, isSyntheticEmail } from "@/market/lib/mask-email";
import { AUTH_BUSY_MIN_MS, withMinDelay } from "@/market/lib/min-delay";
import { formatUzLocal } from "@/market/lib/phone-uz";
import { useClientLocale } from "@/market/lib/use-client-locale";

function splitName(value: string) {
  const trimmed = value.trim();
  const index = trimmed.indexOf(" ");
  if (index < 0) return { first: trimmed, last: "" };
  return { first: trimmed.slice(0, index), last: trimmed.slice(index + 1).trim() };
}

function localeLabel(t: Record<string, string>, value: Locale) {
  if (value === "en") return t.languageEnglish;
  if (value === "ru") return t.languageRussian;
  return t.languageUzbek;
}

function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="bg-cream">
      <div className="border-b border-ink/10 px-8 py-8 text-ink md:px-10 md:py-9">
        <span className="font-sans text-[11px] font-normal uppercase tracking-[0.2em] md:tracking-[0.22em]">
          {title}
        </span>
      </div>
      <div className="px-8 pb-12 pt-8 md:px-10 md:pb-14 md:pt-10">{children}</div>
    </div>
  );
}

function PrefRow({
  label,
  value,
  onClick,
  className,
}: {
  label: string;
  value: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={cn(
        "flex w-full items-center justify-between gap-6 bg-transparent py-6 text-left text-ink",
        className,
      )}
      onClick={onClick}
    >
      <span className="min-w-0 font-sans text-[11px] font-normal uppercase tracking-[0.2em] text-ink/45">
        {label}
      </span>
      <span className="flex shrink-0 items-center gap-3">
        <span className="font-sans text-[13px] font-normal tracking-wide text-ink">{value}</span>
        <CaretRight weight="thin" size={16} className="text-ink" />
      </span>
    </button>
  );
}

export function ProfileEditView() {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const { user, loading } = useAuth();
  const [secureIntent, setSecureIntent] = useState<SecureDrawerIntent | null>(null);
  const [prefKind, setPrefKind] = useState<PreferenceKind | null>(null);
  const [notice, setNotice] = useState("");

  if (loading && !user) {
    return <ProfileSettingsLoading />;
  }

  if (!user) return null;

  return (
    <ProfileHeading title={t.settings}>
      <div className="space-y-3">
        <SettingsSection title={t.settingsDetails}>
          <ProfileDetailsForm
            onSecure={(intent) => {
              setNotice("");
              setSecureIntent(intent);
            }}
            notice={notice}
          />
        </SettingsSection>
        <SettingsSection title={t.settingsPreferences}>
          <div className="divide-y divide-ink/10">
            <PrefRow
              label={t.settingsLanguage}
              value={localeLabel(t, locale)}
              onClick={() => setPrefKind("language")}
            />
          </div>
        </SettingsSection>
      </div>

      <SettingsSecureDrawer
        intent={secureIntent}
        open={Boolean(secureIntent)}
        onClose={() => setSecureIntent(null)}
        onSuccess={(message) => setNotice(message)}
      />
      <SettingsPreferenceDrawer kind={prefKind} open={Boolean(prefKind)} onClose={() => setPrefKind(null)} />
    </ProfileHeading>
  );
}

function ProfileDetailsForm({
  onSecure,
  notice,
}: {
  onSecure: (intent: SecureDrawerIntent) => void;
  notice: string;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const { user, updateProfile } = useAuth();
  const initial = splitName(user?.display_name || "");
  const [firstName, setFirstName] = useState(initial.first);
  const [lastName, setLastName] = useState(initial.last);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Array<"firstName">>([]);
  const [saved, setSaved] = useState(false);

  if (!user) return null;

  const phone = user.phone_verified ? (user.phone || "").trim() : "";
  const phoneLocked = Boolean(phone);
  const hasRealEmail = Boolean(user.email) && !isSyntheticEmail(user.email);
  const savedName = splitName(user.display_name || "");
  const dirty = firstName !== savedName.first || lastName !== savedName.last;
  const locked = busy || !dirty;
  const needsEmailVerify = hasRealEmail && !user.email_verified;
  const canAddEmail = !hasRealEmail;
  const emailAction: SecureDrawerIntent | null = canAddEmail
    ? "add_email"
    : needsEmailVerify
      ? "verify_email"
      : null;
  const phoneAction: SecureDrawerIntent | null = !phoneLocked ? "add_phone" : null;

  const fail = (message: string, next: Array<"firstName">) => {
    setError(message);
    setFields(next);
    setSaved(false);
  };

  const edit = (setter: (value: string) => void) => (value: string) => {
    setError("");
    setFields([]);
    setSaved(false);
    setter(value);
  };

  const reset = () => {
    const next = splitName(user.display_name || "");
    setFirstName(next.first);
    setLastName(next.last);
    setError("");
    setFields([]);
    setSaved(false);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!dirty) return;
    if (!firstName.trim()) {
      fail(t.requiredField, ["firstName"]);
      return;
    }
    setBusy(true);
    setError("");
    setFields([]);
    setSaved(false);
    try {
      await withMinDelay(AUTH_BUSY_MIN_MS, async () => {
        await updateProfile({
          display_name: `${firstName.trim()} ${lastName.trim()}`.trim(),
        });
      });
      setSaved(true);
    } catch (err) {
      if (err instanceof ClientApiError && err.code === "NETWORK_OFFLINE") fail(t.networkOffline, []);
      else fail(t.profileSaveError, []);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form noValidate onSubmit={(event) => void onSubmit(event)} className="space-y-10">
      <div className="flex gap-8">
        <TextField
          id="profile-first-name"
          label={t.firstName}
          autoComplete="given-name"
          value={firstName}
          invalid={fields.includes("firstName")}
          className="min-w-0 flex-1"
          onChange={(event) => edit(setFirstName)(event.target.value)}
        />
        <TextField
          id="profile-last-name"
          label={t.lastName}
          autoComplete="family-name"
          value={lastName}
          className="min-w-0 flex-1"
          onChange={(event) => edit(setLastName)(event.target.value)}
        />
      </div>
      <div className="flex gap-8">
        {emailAction ? (
          <button
            type="button"
            className="niko-field relative min-w-0 flex-1 bg-transparent pt-6 text-left"
            onClick={() => onSecure(emailAction)}
          >
            <span className="pointer-events-none absolute left-0 top-0 font-sans text-[11px] font-normal uppercase tracking-[0.2em] text-ink">
              {t.emailLabel}
            </span>
            <span className="flex h-12 items-center border-b border-ink/25 font-sans text-[13px] font-normal tracking-wide transition-colors duration-300 hover:border-ink">
              <span className={hasRealEmail ? "text-ink" : "text-muted"}>
                {hasRealEmail ? maskEmail(user.email) : ""}
              </span>
            </span>
          </button>
        ) : (
          <div className="niko-field relative min-w-0 flex-1 pt-6">
            <p className="absolute left-0 top-0 font-sans text-[11px] font-normal uppercase tracking-[0.2em] text-ink">
              {t.emailLabel}
            </p>
            <p className="flex h-12 items-center border-b border-ink/15 font-sans text-[13px] font-normal tracking-wide text-muted">
              {maskEmail(user.email)}
            </p>
          </div>
        )}
        {phoneAction ? (
          <button
            type="button"
            className="niko-field relative min-w-0 flex-1 bg-transparent pt-6 text-left"
            onClick={() => onSecure(phoneAction)}
          >
            <span className="pointer-events-none absolute left-0 top-0 font-sans text-[11px] font-normal uppercase tracking-[0.2em] text-ink">
              {t.phoneLabel}
            </span>
            <span className="flex h-12 items-center border-b border-ink/25 font-sans text-[13px] font-normal tracking-wide text-ink transition-colors duration-300 hover:border-ink">
              <span className="shrink-0 select-none pr-2">+998</span>
              <span className={phoneLocked ? "text-ink" : "text-muted"}>{formatUzLocal(phone)}</span>
            </span>
          </button>
        ) : (
          <div className="niko-field relative min-w-0 flex-1 pt-6">
            <p className="absolute left-0 top-0 font-sans text-[11px] font-normal uppercase tracking-[0.2em] text-ink">
              {t.phoneLabel}
            </p>
            <p className="flex h-12 items-center border-b border-ink/15 font-sans text-[13px] font-normal tracking-wide text-muted">
              <span className="shrink-0 select-none pr-2 text-ink">+998</span>
              <span>{formatUzLocal(phone)}</span>
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="secondary" onClick={() => onSecure("change_password")}>
          {t.changePassword}
        </Button>
      </div>

      {error ? (
        <p className="pt-2 font-sans text-[13px] font-normal tracking-wide text-[var(--danger)]">{error}</p>
      ) : null}
      {notice && !error ? (
        <p className="pt-2 font-sans text-[13px] font-normal tracking-wide text-muted">{notice}</p>
      ) : null}
      {saved ? <p className="pt-2 font-sans text-[13px] font-normal tracking-wide text-muted">{t.profileSaved}</p> : null}
      <div className="flex justify-end gap-3 pt-8">
        <Button type="button" variant="secondary" disabled={locked} onClick={reset}>
          {t.cancel}
        </Button>
        <Button type="submit" loading={busy} disabled={!dirty}>
          {t.saveChanges}
        </Button>
      </div>
    </form>
  );
}
