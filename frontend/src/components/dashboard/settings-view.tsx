"use client";

import { Camera, Check, Download, Receipt, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { ChangePasswordModal } from "@/components/dashboard/change-password-modal";
import {
  formatMobileCardTitle,
  MobileTableCard,
  MobileTableCardList,
  MobileTableDetailRow,
} from "@/components/dashboard/mobile-table-cards";
import { PlanGateModal } from "@/components/dashboard/plan-gate-modal";
import { ProfileAvatar } from "@/components/dashboard/profile-avatar";
import { QueryError } from "@/components/dashboard/query-error";
import {
  RowActionsItem,
  RowActionsMenu,
} from "@/components/dashboard/row-actions-menu";
import { TableEmptyState } from "@/components/dashboard/table-empty-state";
import { TablePagination } from "@/components/dashboard/table-pagination";
import { Button } from "@/components/ui/button";
import { DashboardPageSkeleton } from "@/components/ui/skeleton";
import { showToast } from "@/components/toast/toast-provider";
import { getFilterCopy } from "@/content/dashboard/filters";
import { getDashboardCopy } from "@/content/dashboard/messages";
import type {
  InvoiceStatusKey,
  SettingsPageCopy,
  SettingsTabKey,
} from "@/content/dashboard/settings";
import { apiErrorMessage } from "@/lib/api-error-message";
import {
  downloadBillingInvoiceReceipt,
  fetchBillingInvoiceStatus,
  fetchBillingSummary,
  fetchMeSettings,
  patchCurrentStore,
  patchMe,
  patchNotificationPrefs,
  selectBillingPlan,
  uploadMedia,
} from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import {
  fillDateTemplate,
  formatLocaleDate,
  formatUzs,
} from "@/lib/format";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { formatShowingLabel, paginateItems } from "@/lib/pagination";
import {
  UZ_PHONE_PREFIX,
  formatUzLocalPhone,
} from "@/lib/phone";
import { setProfileAvatarUrl } from "@/lib/profile-avatar-store";
import {
  QUERY_KEYS,
  markQueryCacheStale,
  writeQueryCache,
} from "@/lib/query-cache";
import { useDashboardTab } from "@/lib/use-dashboard-tab";
import { useProfileAvatar } from "@/lib/use-profile-avatar";
import type {
  BillingInvoice,
  MePlan,
  NotificationPrefs,
  PlanCode,
} from "@/types/api";
import type { Locale } from "@/types/landing";
import { useIsPlatformAdmin } from "@/lib/dashboard-identity";

const INVOICE_PAGE_SIZE = 5;

const invoiceStatusTone: Record<InvoiceStatusKey, string> = {
  paid: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  unpaid: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
};

const InvoiceStatusIcon = {
  paid: Check,
  unpaid: X,
} as const;

const PREF_KEYS = [
  "new_order",
  "low_stock",
  "new_customer",
  "broadcast_done",
] as const satisfies readonly (keyof NotificationPrefs)[];

type SettingsViewProps = {
  copy: SettingsPageCopy;
  locale: Locale;
  initialTab?: string | null;
};

const TAB_ORDER = [
  "account",
  "notifications",
  "billing",
] as const satisfies readonly SettingsTabKey[];

const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

const fieldClass =
  "w-full rounded-2xl bg-inset px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent/40";

function Field({
  label,
  value,
  onChange,
  multiline = false,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  multiline?: boolean;
  maxLength?: number;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-muted">{label}</span>
      {multiline ? (
        <textarea
          rows={3}
          name={undefined}
          value={value}
          maxLength={maxLength}
          onChange={(event) => onChange(event.target.value)}
          className={cn(fieldClass, "resize-none")}
        />
      ) : (
        <input
          type="text"
          name={undefined}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={fieldClass}
        />
      )}
    </label>
  );
}

function apiErrorDetail(error: unknown, fallback: string): string {
  return apiErrorMessage(error, fallback);
}

function planName(
  plan: MePlan | null | undefined,
  labels: SettingsPageCopy["billing"]["planLabels"],
): string {
  if (!plan?.code) return labels.start;
  return labels[plan.code] ?? labels.business;
}

function planUntilLine(
  plan: MePlan | null | undefined,
  billing: SettingsPageCopy["billing"],
  locale: Locale,
): string {
  if (!plan || plan.status === "none") return billing.none;
  if (plan.status === "expired") return billing.expired;
  const date = formatLocaleDate(plan.active_until, locale);
  if (!date) return billing.none;
  return fillDateTemplate(billing.activeUntil, date);
}

export function SettingsView({ copy, locale, initialTab }: SettingsViewProps) {
  const isPlatformAdmin = useIsPlatformAdmin();
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const {
    data: me,
    loading: meLoading,
    error: meError,
    reload: reloadMe,
    mutate: mutateMe,
  } = useCachedQuery(QUERY_KEYS.meSettings, fetchMeSettings, { staleMs: 45_000 });

  const {
    data: billing,
    loading: billingLoading,
    error: billingError,
    reload: reloadBilling,
    mutate: mutateBilling,
  } = useCachedQuery(QUERY_KEYS.billingSummary, fetchBillingSummary, {
    staleMs: 45_000,
    enabled: !isPlatformAdmin,
  });

  const tabOrder = useMemo<readonly SettingsTabKey[]>(
    () => (isPlatformAdmin ? TAB_ORDER.filter((k) => k !== "billing") : TAB_ORDER),
    [isPlatformAdmin],
  );
  const [tab, setTab] = useDashboardTab(tabOrder, "account", initialTab);
  const showStoreAccountBlock = Boolean(me?.current_store) && !isPlatformAdmin;
  const credentialsManaged = me?.ops_role === "starpay" && !me.is_platform_admin;
  const [profileBaseline, setProfileBaseline] = useState({
    firstName: "",
    lastName: "",
  });
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [storeBaseline, setStoreBaseline] = useState({
    name: "",
    description: "",
  });
  const [storeName, setStoreName] = useState("");
  const [description, setDescription] = useState("");
  const [phoneValue, setPhoneValue] = useState("");
  const initialToggles = useMemo(
    () =>
      Object.fromEntries(
        copy.notifications.items.map((item) => [item.id, item.on]),
      ) as Record<string, boolean>,
    [copy.notifications.items],
  );
  const [toggleBaseline, setToggleBaseline] = useState(initialToggles);
  const [toggles, setToggles] = useState(initialToggles);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [selectingPlan, setSelectingPlan] = useState(false);
  const [invoiceMenuId, setInvoiceMenuId] = useState<number | null>(null);
  const [invoicePage, setInvoicePage] = useState(1);
  const invoices = billing?.invoices ?? [];
  const pagedInvoices = useMemo(
    () => paginateItems(invoices, invoicePage, INVOICE_PAGE_SIZE),
    [invoices, invoicePage],
  );

  useEffect(() => {
    if (invoicePage !== pagedInvoices.page) {
      setInvoicePage(pagedInvoices.page);
    }
  }, [invoicePage, pagedInvoices.page]);
  const storedAvatar = useProfileAvatar();
  const [photoDraftPreview, setPhotoDraftPreview] = useState<
    string | null | undefined
  >(undefined);
  const [photoDraftFile, setPhotoDraftFile] = useState<File | null>(null);
  const [accountSaving, setAccountSaving] = useState(false);
  const [notificationsSaving, setNotificationsSaving] = useState(false);
  const [hydratedFromMe, setHydratedFromMe] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const photoUrl =
    photoDraftPreview !== undefined ? photoDraftPreview : storedAvatar;

  useEffect(() => {
    if (!me || hydratedFromMe) return;
    setProfileBaseline({
      firstName: me.first_name,
      lastName: me.last_name,
    });
    setFirstName(me.first_name);
    setLastName(me.last_name);
    setPhoneValue(me.phone);
    const desc = me.current_store?.description ?? "";
    if (me.current_store) {
      setStoreBaseline({
        name: me.current_store.name,
        description: desc,
      });
      setStoreName(me.current_store.name);
      setDescription(desc);
    }
    const prefs = me.notification_prefs;
    if (prefs) {
      const next: Record<string, boolean> = {};
      for (const key of PREF_KEYS) {
        next[key] = prefs[key];
      }
      setToggleBaseline(next);
      setToggles(next);
    }
    if (me.photo_url) {
      setProfileAvatarUrl(me.photo_url);
    }
    setHydratedFromMe(true);
  }, [hydratedFromMe, me]);

  const phoneDisplay = formatUzLocalPhone(phoneValue);
  const lastNameLabel = `${copy.account.lastName} ${copy.account.lastNameOptional}`;

  const profileDirty =
    firstName !== profileBaseline.firstName ||
    lastName !== profileBaseline.lastName ||
    photoDraftFile != null ||
    (photoDraftPreview !== undefined && photoDraftPreview !== storedAvatar);

  const storeDirty =
    storeName !== storeBaseline.name ||
    description !== storeBaseline.description;

  const accountDirty = profileDirty || (showStoreAccountBlock && storeDirty);

  const notificationsDirty = Object.keys(toggleBaseline).some(
    (id) => (toggles[id] ?? false) !== (toggleBaseline[id] ?? false),
  );

  const onPhotoChange = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast(copy.account.photoInvalid, "error");
      return;
    }
    if (file.size > PHOTO_MAX_BYTES) {
      showToast(copy.account.photoTooLarge, "error");
      return;
    }
    setPhotoDraftFile(file);
    setPhotoDraftPreview((prev) => {
      if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    if (photoInputRef.current) photoInputRef.current.value = "";
  };

  const saveAccount = async () => {
    if (accountSaving || !accountDirty) return;
    setAccountSaving(true);
    try {
      if (profileDirty) {
        const nameDirty =
          firstName !== profileBaseline.firstName ||
          lastName !== profileBaseline.lastName;
        const patch: {
          first_name?: string;
          last_name?: string;
          photo_media_id?: string;
        } = {};
        if (nameDirty) {
          patch.first_name = firstName;
          patch.last_name = lastName;
        }
        if (photoDraftFile) {
          const media = await uploadMedia(photoDraftFile);
          patch.photo_media_id = media.id;
        }
        if (Object.keys(patch).length > 0) {
          const nextMe = await patchMe(patch);
          writeQueryCache(QUERY_KEYS.meSettings, nextMe);
          mutateMe(nextMe);
          setProfileBaseline({
            firstName: nextMe.first_name,
            lastName: nextMe.last_name,
          });
          setFirstName(nextMe.first_name);
          setLastName(nextMe.last_name);
          if (nextMe.photo_url) {
            setProfileAvatarUrl(nextMe.photo_url);
          }
          setPhotoDraftPreview((prev) => {
            if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
            return undefined;
          });
          setPhotoDraftFile(null);
          markQueryCacheStale(QUERY_KEYS.meShell);
        }
      }
      if (showStoreAccountBlock && storeDirty) {
        const store = await patchCurrentStore({
          name: storeName,
          description,
        });
        setStoreBaseline({
          name: store.name,
          description: store.description ?? "",
        });
        setStoreName(store.name);
        setDescription(store.description ?? "");
        if (me) {
          const nextMe = {
            ...me,
            current_store: {
              ...(me.current_store ?? store),
              ...store,
            },
          };
          writeQueryCache(QUERY_KEYS.meSettings, nextMe);
          mutateMe(nextMe);
        }
        markQueryCacheStale(QUERY_KEYS.meShell);
        markQueryCacheStale(QUERY_KEYS.stores);
      }
      showToast(copy.saved, "success");
    } catch (error: unknown) {
      showToast(apiErrorDetail(error, copy.saveFailed), "error");
    } finally {
      setAccountSaving(false);
    }
  };

  const saveNotifications = async () => {
    if (notificationsSaving || !notificationsDirty) return;
    setNotificationsSaving(true);
    try {
      const body: Partial<NotificationPrefs> = {};
      for (const key of PREF_KEYS) {
        if ((toggles[key] ?? false) !== (toggleBaseline[key] ?? false)) {
          body[key] = toggles[key] ?? false;
        }
      }
      const prefs = await patchNotificationPrefs(body);
      const next: Record<string, boolean> = {};
      for (const key of PREF_KEYS) {
        next[key] = prefs[key];
      }
      setToggleBaseline(next);
      setToggles(next);
      if (me) {
        const nextMe = { ...me, notification_prefs: prefs };
        writeQueryCache(QUERY_KEYS.meSettings, nextMe);
        mutateMe(nextMe);
      }
      showToast(copy.saved, "success");
    } catch (error: unknown) {
      showToast(apiErrorDetail(error, copy.saveFailed), "error");
    } finally {
      setNotificationsSaving(false);
    }
  };

  const activePlan = billing?.plan ?? me?.plan ?? null;

  const onSelectPlan = async (
    planCode: PlanCode,
    opts?: { method?: "click" | "payme" },
  ) => {
    setSelectingPlan(true);
    try {
      const result = await selectBillingPlan({
        plan_code: planCode,
        method: opts?.method,
      });
      mutateBilling((prev) =>
        prev
          ? {
              ...prev,
              plan: result.plan,
              invoices: result.invoice
                ? [
                    result.invoice,
                    ...prev.invoices.filter((row) => row.id !== result.invoice?.id),
                  ]
                : prev.invoices,
            }
          : { plan: result.plan, invoices: result.invoice ? [result.invoice] : [] },
      );
      markQueryCacheStale(QUERY_KEYS.meShell);
      markQueryCacheStale(QUERY_KEYS.meSettings);
      markQueryCacheStale(QUERY_KEYS.billingSummary);
      if (!result.pay_url) {
        await reloadBilling();
        await reloadMe();
      }
      return result;
    } catch (error: unknown) {
      const detail = apiErrorDetail(error, copy.saveFailed);
      showToast(detail, "error");
      throw error instanceof Error ? error : new Error(detail);
    } finally {
      setSelectingPlan(false);
    }
  };

  const onWaitPaid = async (invoiceId: number) => {
    const started = Date.now();
    while (Date.now() - started < 5 * 60 * 1000) {
      try {
        const status = await fetchBillingInvoiceStatus(invoiceId);
        if (status.paid) {
          mutateBilling((prev) =>
            prev
              ? {
                  ...prev,
                  plan: status.plan,
                  invoices: prev.invoices.map((row) =>
                    row.id === status.invoice.id ? status.invoice : row,
                  ),
                }
              : { plan: status.plan, invoices: [status.invoice] },
          );
          markQueryCacheStale(QUERY_KEYS.meShell);
          markQueryCacheStale(QUERY_KEYS.meSettings);
          markQueryCacheStale(QUERY_KEYS.billingSummary);
          await reloadBilling();
          await reloadMe();
          return;
        }
      } catch {
        /* keep polling */
      }
      await new Promise((r) => setTimeout(r, 2500));
    }
    throw new Error(copy.saveFailed);
  };

  const planSuccessCopy = getDashboardCopy(locale).plan;

  if (!me) {
    if (meError) {
      return <QueryError error={meError} onRetry={() => void reloadMe()} />;
    }
    return <DashboardPageSkeleton label="Loading settings" />;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {tabOrder.map((key) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                "inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-medium transition-colors",
                active ? "bg-accent text-on-accent" : "bg-surface text-muted hover:text-ink",
              )}
            >
              {copy.tabs[key]}
            </button>
          );
        })}
      </div>

      {tab === "account" ? (
        <>
        <form
          method="post"
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void saveAccount();
          }}
        >
          <div
            className={cn(
              "grid items-start gap-4 lg:items-stretch",
              showStoreAccountBlock
                ? "sm:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]"
                : "sm:grid-cols-1",
            )}
          >
            <section className="flex min-w-0 flex-col rounded-2xl bg-surface p-4 sm:p-5">
              <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">
                {copy.account.profileTitle}
              </h2>
              <div className="flex flex-1 flex-col gap-6 lg:flex-row lg:items-center lg:gap-4">
                <div className="mx-auto shrink-0 px-2 lg:mx-0 lg:px-0">
                  <div className="relative">
                    <ProfileAvatar
                      src={photoUrl}
                      className="h-28 w-28 sm:h-32 sm:w-32"
                      iconClassName="h-12 w-12 sm:h-14 sm:w-14"
                    />
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(event) => onPhotoChange(event.target.files?.[0])}
                    />
                    <button
                      type="button"
                      className="absolute bottom-0.5 right-0.5 inline-flex h-9 w-9 items-center justify-center rounded-full bg-accent text-on-accent sm:h-10 sm:w-10"
                      aria-label={copy.account.changePhoto}
                      onClick={() => photoInputRef.current?.click()}
                    >
                      <Camera className="h-4 w-4" strokeWidth={2} />
                    </button>
                  </div>
                </div>
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field
                      label={copy.account.firstName}
                      value={firstName}
                      onChange={setFirstName}
                    />
                    <Field
                      label={lastNameLabel}
                      value={lastName}
                      onChange={setLastName}
                    />
                  </div>
                  <div className="block space-y-1.5">
                    <span className="text-xs font-medium text-muted">{copy.account.phone}</span>
                    <div className="flex gap-2">
                      <span className="inline-flex shrink-0 items-center rounded-2xl bg-inset px-3.5 py-2.5 text-sm font-semibold tabular-nums text-muted">
                        {UZ_PHONE_PREFIX}
                      </span>
                      <div
                        aria-readonly="true"
                        className={cn(
                          fieldClass,
                          "cursor-default text-muted select-none",
                        )}
                      >
                        {phoneDisplay}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {showStoreAccountBlock ? (
              <section className="min-w-0 rounded-2xl bg-surface p-4 sm:p-5">
                <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">
                  {copy.account.storeTitle}
                </h2>
                <div className="space-y-3">
                  <Field label={copy.store.name} value={storeName} onChange={setStoreName} />
                  <div>
                    <Field
                      label={copy.store.description}
                      value={description}
                      onChange={setDescription}
                      multiline
                      maxLength={copy.store.descriptionMax}
                    />
                    <p className="mt-2 text-left text-xs tabular-nums text-muted">
                      {description.length}/{copy.store.descriptionMax}
                    </p>
                  </div>
                </div>
              </section>
            ) : null}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {credentialsManaged ? (
              <p className="text-sm text-muted">{copy.account.credentialsManaged}</p>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-full px-4 text-sm"
                onClick={() => setPasswordOpen(true)}
              >
                {copy.account.changePassword}
              </Button>
            )}
            <Button
              type="submit"
              variant="accent"
              className="h-10 rounded-full px-4 text-sm"
              disabled={!accountDirty}
              loading={accountSaving}
            >
              {copy.save}
            </Button>
          </div>
        </form>

          {credentialsManaged ? null : (
            <ChangePasswordModal
              open={passwordOpen}
              onClose={() => setPasswordOpen(false)}
              copy={copy.changePasswordModal}
            />
          )}
        </>
      ) : null}

      {tab === "notifications" ? (
        <form
          method="post"
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void saveNotifications();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {copy.notifications.items.map((item) => {
              const on = toggles[item.id] ?? false;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">{item.label}</p>
                    <p className="mt-0.5 text-xs text-muted">{item.hint}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    onClick={() =>
                      setToggles((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                    }
                    className={cn(
                      "relative h-7 w-12 shrink-0 rounded-full transition-colors",
                      on ? "bg-accent" : "bg-inset",
                    )}
                  >
                    <span
                      className={cn(
                        "absolute top-0.5 h-6 w-6 rounded-full bg-white transition-transform",
                        on ? "left-5" : "left-0.5",
                      )}
                    />
                  </button>
                </div>
              );
            })}
          </div>
          <div className="flex justify-end max-sm:block">
            <Button
              type="submit"
              variant="accent"
              className="h-10 w-full rounded-full px-4 text-sm sm:w-fit"
              disabled={!notificationsDirty}
              loading={notificationsSaving}
            >
              {copy.save}
            </Button>
          </div>
        </form>
      ) : null}

      {tab === "billing" ? (
        <div className="flex flex-col gap-4">
          {billingLoading && !billing ? (
            <DashboardPageSkeleton label="Loading billing" />
          ) : billingError && !billing ? (
            <QueryError error={billingError} onRetry={() => void reloadBilling()} />
          ) : (
            <div className="grid items-start gap-4 sm:grid-cols-[minmax(0,1fr)_17.5rem]">
              {invoices.length === 0 ? (
                <div className="min-w-0 sm:order-1">
                  <TableEmptyState
                    icon={Receipt}
                    title={copy.billing.emptyInvoices.title}
                    description={copy.billing.emptyInvoices.description}
                  />
                </div>
              ) : (
                <section className="min-w-0 space-y-4 rounded-2xl bg-surface p-4 sm:order-1 sm:p-5">
                  <h2 className="text-sm font-semibold text-ink sm:text-base">
                    {copy.billing.invoices}
                  </h2>
                  <MobileTableCardList tone="inset" beside>
                    {pagedInvoices.items.map((row) => {
                      const status = row.status as InvoiceStatusKey;
                      const Icon =
                        InvoiceStatusIcon[status] ?? InvoiceStatusIcon.unpaid;
                      return (
                        <MobileTableCard
                          key={row.id}
                          title={formatMobileCardTitle(
                            copy.billing.cardTitle,
                            row.id,
                          )}
                        >
                          <MobileTableDetailRow
                            label={copy.billing.columns.date}
                            value={
                              formatLocaleDate(row.date, locale) || row.date
                            }
                          />
                          <MobileTableDetailRow
                            label={copy.billing.columns.type}
                            value={
                              <span className="inline-flex flex-wrap items-center justify-end gap-2">
                                <span className="font-medium">
                                  {copy.billing.typeSubscription}
                                </span>
                                {row.is_latest ? (
                                  <span className="inline-flex min-h-6 items-center rounded-full bg-surface px-2 text-[11px] font-semibold text-muted">
                                    {copy.billing.latestBadge}
                                  </span>
                                ) : null}
                              </span>
                            }
                          />
                          <MobileTableDetailRow
                            label={copy.billing.columns.reference}
                            value={
                              <span className="font-semibold tabular-nums">
                                {row.reference}
                              </span>
                            }
                          />
                          <MobileTableDetailRow
                            label={copy.billing.columns.status}
                            value={
                              <span
                                className={cn(
                                  "inline-flex min-h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold",
                                  invoiceStatusTone[status] ??
                                    invoiceStatusTone.unpaid,
                                )}
                              >
                                <Icon
                                  className="h-3.5 w-3.5"
                                  strokeWidth={2.25}
                                  aria-hidden
                                />
                                {copy.billing.statuses[status] ?? status}
                              </span>
                            }
                          />
                          <MobileTableDetailRow
                            label={copy.billing.columns.amount}
                            value={
                              <span className="font-semibold tabular-nums">
                                {formatUzs(row.amount)}
                                {copy.billing.currencySuffix}
                              </span>
                            }
                          />
                        </MobileTableCard>
                      );
                    })}
                  </MobileTableCardList>
                  <div className="hidden overflow-x-auto lg:block">
                    <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-border text-xs font-medium text-muted">
                          <th className="pb-3 pr-3 font-medium">
                            {copy.billing.columns.date}
                          </th>
                          <th className="pb-3 pr-3 font-medium">
                            {copy.billing.columns.type}
                          </th>
                          <th className="pb-3 pr-3 font-medium">
                            {copy.billing.columns.reference}
                          </th>
                          <th className="pb-3 pr-3 font-medium">
                            {copy.billing.columns.status}
                          </th>
                          <th className="pb-3 pr-3 font-medium">
                            {copy.billing.columns.amount}
                          </th>
                          <th className="w-10 pb-3 font-medium">
                            <span className="sr-only">
                              {copy.billing.columns.actions}
                            </span>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {pagedInvoices.items.map((row) => {
                          const status = row.status as InvoiceStatusKey;
                          const Icon =
                            InvoiceStatusIcon[status] ??
                            InvoiceStatusIcon.unpaid;
                          return (
                            <tr key={row.id} className="align-middle">
                              <td className="py-3.5 pr-3 text-sm text-muted">
                                {formatLocaleDate(row.date, locale) ||
                                  row.date}
                              </td>
                              <td className="py-3.5 pr-3">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-medium text-ink">
                                    {copy.billing.typeSubscription}
                                  </span>
                                  {row.is_latest ? (
                                    <span className="inline-flex min-h-6 items-center rounded-full bg-inset px-2 text-[11px] font-semibold text-muted">
                                      {copy.billing.latestBadge}
                                    </span>
                                  ) : null}
                                </div>
                              </td>
                              <td className="py-3.5 pr-3 text-sm font-semibold tabular-nums text-ink">
                                {row.reference}
                              </td>
                              <td className="py-3.5 pr-3">
                                <span
                                  className={cn(
                                    "inline-flex min-h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold",
                                    invoiceStatusTone[status] ??
                                      invoiceStatusTone.unpaid,
                                  )}
                                >
                                  <Icon
                                    className="h-3.5 w-3.5"
                                    strokeWidth={2.25}
                                    aria-hidden
                                  />
                                  {copy.billing.statuses[status] ?? status}
                                </span>
                              </td>
                              <td className="py-3.5 pr-3 text-sm font-semibold tabular-nums text-ink">
                                {formatUzs(row.amount)}
                                {copy.billing.currencySuffix}
                              </td>
                              <td className="py-3.5">
                                <RowActionsMenu
                                  open={invoiceMenuId === row.id}
                                  onOpenChange={(next) =>
                                    setInvoiceMenuId(next ? row.id : null)
                                  }
                                  label={copy.billing.rowActions}
                                  sheetTitle={filters.sheetAction}
                                >
                                  <RowActionsItem
                                    onClick={() => {
                                      void downloadInvoiceReceipt(row).catch(
                                        (error: unknown) => {
                                          showToast(
                                            apiErrorMessage(error, copy.saveFailed),
                                            "error",
                                          );
                                        },
                                      );
                                      setInvoiceMenuId(null);
                                    }}
                                  >
                                    <Download
                                      className="h-4 w-4 shrink-0 text-muted"
                                      strokeWidth={1.75}
                                    />
                                    {copy.billing.downloadInvoice}
                                  </RowActionsItem>
                                </RowActionsMenu>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <TablePagination
                    page={pagedInvoices.page}
                    pageCount={pagedInvoices.pageCount}
                    total={pagedInvoices.total}
                    showing={formatShowingLabel(
                      copy.billing.showing,
                      copy.billing.showingTotal,
                      pagedInvoices,
                    )}
                    onPageChange={setInvoicePage}
                    controlsTone="inset"
                  />
                </section>
              )}

              <section className="order-first self-start rounded-2xl bg-surface p-4 sm:sticky sm:top-4 sm:order-2 sm:w-[17.5rem] sm:p-5">
                <p className="text-xs font-medium text-muted">
                  {copy.billing.plan}
                </p>
                <p className="mt-1 text-xl font-semibold text-ink">
                  {planName(activePlan, copy.billing.planLabels)}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {planUntilLine(activePlan, copy.billing, locale)}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4 h-10 w-full rounded-full text-sm"
                  onClick={() => setPlanModalOpen(true)}
                >
                  {copy.billing.manage}
                </Button>
              </section>
            </div>
          )}
        </div>
      ) : null}

      {!isPlatformAdmin ? (
        <PlanGateModal
          plan={activePlan}
          open={planModalOpen}
          blocking={false}
          locale={locale}
          selecting={selectingPlan}
          successTitle={planSuccessCopy.successTitle}
          successText={planSuccessCopy.successText}
          successContinue={planSuccessCopy.successContinue}
          paymentTitle={planSuccessCopy.paymentTitle}
          paymentContinue={planSuccessCopy.paymentContinue}
          paymentClick={planSuccessCopy.paymentClick}
          paymentPayme={planSuccessCopy.paymentPayme}
          onSelect={onSelectPlan}
          onWaitPaid={onWaitPaid}
          onClose={() => setPlanModalOpen(false)}
        />
      ) : null}
    </div>
  );
}

async function downloadInvoiceReceipt(row: BillingInvoice) {
  await downloadBillingInvoiceReceipt(
    row.id,
    `${row.reference || `invoice-${row.id}`}.html`,
  );
}

