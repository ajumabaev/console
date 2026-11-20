"use client";

import { useEffect, useId, useMemo, useState } from "react";

import { ConfirmModal } from "@/components/dashboard/confirm-modal";
import { FloatingPageActions } from "@/components/dashboard/floating-page-actions";
import { FormSelect } from "@/components/dashboard/form-select";
import { QueryError } from "@/components/dashboard/query-error";
import { showToast } from "@/components/toast/toast-provider";
import { Button } from "@/components/ui/button";
import { useLocalizedRouter } from "@/components/ui/localized-link";
import { DashboardPageSkeleton } from "@/components/ui/skeleton";
import type { CategoryEditCopy } from "@/content/dashboard/category-edit";
import { ApiError } from "@/lib/api-client";
import { apiErrorMessage } from "@/lib/api-error-message";
import {
  deleteCategory,
  fetchCategoriesList,
  fetchCategory,
  patchCategory,
} from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { markQueryCacheStale, QUERY_KEYS } from "@/lib/query-cache";

type CategoryEditViewProps = {
  copy: CategoryEditCopy;
  categoryId: number;
};

const fieldClass =
  "w-full rounded-2xl bg-inset px-3.5 py-2.5 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent/40";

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
        checked ? "bg-accent" : "bg-canvas",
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

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-surface p-4 sm:p-5">
      <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">{title}</h2>
      {children}
    </section>
  );
}

export function CategoryEditView({ copy, categoryId }: CategoryEditViewProps) {
  const router = useLocalizedRouter();
  const nameId = useId();
  const {
    data,
    loading,
    error,
    reload,
  } = useCachedQuery(
    QUERY_KEYS.category(categoryId),
    () => fetchCategory(categoryId),
    { staleMs: 45_000 },
  );

  const { data: categoriesData } = useCachedQuery(
    QUERY_KEYS.categories,
    () => fetchCategoriesList(),
    { staleMs: 60_000 },
  );

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [parentId, setParentId] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [showInMenu, setShowInMenu] = useState(true);
  const [showInCatalog, setShowInCatalog] = useState(false);
  const [baseline, setBaseline] = useState({
    name: "",
    sortOrder: "0",
    isActive: true,
  });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [nameError, setNameError] = useState<string>();

  useEffect(() => {
    if (!data) return;
    const nextName = data.name || "";
    const nextSort = String(data.sort_order ?? 0);
    const nextActive = Boolean(data.is_active);
    setName(nextName);
    setBaseline({
      name: nextName,
      sortOrder: nextSort,
      isActive: nextActive,
    });
    setSortOrder(nextSort);
    setIsActive(nextActive);
    setDescription("");
    setParentId("");
    setShowInMenu(true);
    setShowInCatalog(false);
    setNameError(undefined);
    setConfirmDelete(false);
  }, [data]);

  const categories = categoriesData?.items ?? [];
  const parentOptions = useMemo(
    () => [
      { value: "", label: copy.settings.parentNone },
      ...categories
        .filter((item) => item.id !== categoryId)
        .map((item) => ({
          value: String(item.id),
          label: item.name,
        })),
    ],
    [categories, categoryId, copy.settings.parentNone],
  );

  const busy = saving || deleting;
  const dirty =
    name.trim() !== baseline.name.trim() ||
    sortOrder !== baseline.sortOrder ||
    isActive !== baseline.isActive;

  const onCancel = () => {
    router.push("/dashboard/categories");
  };

  const onSave = async () => {
    if (busy) return;
    if (!name.trim()) {
      setNameError(copy.validation.nameRequired);
      return;
    }
    setNameError(undefined);
    setSaving(true);
    try {
      const next = await patchCategory(categoryId, {
        name: name.trim(),
        is_active: isActive,
        sort_order: Number(sortOrder || "0"),
      });
      setBaseline({
        name: next.name || "",
        sortOrder: String(next.sort_order ?? 0),
        isActive: Boolean(next.is_active),
      });
      setName(next.name || "");
      setSortOrder(String(next.sort_order ?? 0));
      setIsActive(Boolean(next.is_active));
      markQueryCacheStale(QUERY_KEYS.categories);
      markQueryCacheStale(QUERY_KEYS.category(categoryId));
      showToast(copy.toasts.saved, "success");
    } catch (error: unknown) {
      if (error instanceof ApiError && error.code === "CATEGORY_NAME_TAKEN") {
        showToast(copy.toasts.nameTaken, "error");
      } else {
        showToast(apiErrorMessage(error, copy.toasts.saveFailed), "error");
      }
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    if (busy) return;
    setDeleting(true);
    try {
      await deleteCategory(categoryId);
      markQueryCacheStale(QUERY_KEYS.categories);
      markQueryCacheStale(QUERY_KEYS.category(categoryId));
      showToast(copy.toasts.deleted, "success");
      router.push("/dashboard/categories");
    } catch (error: unknown) {
      if (error instanceof ApiError && error.code === "CATEGORY_NOT_EMPTY") {
        showToast(copy.toasts.notEmpty, "error");
      } else {
        showToast(copy.toasts.deleteFailed, "error");
      }
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  if (loading && !data) {
    return <DashboardPageSkeleton label="Loading category" />;
  }

  if (error && !data) {
    const notFound =
      error instanceof ApiError && error.code === "CATEGORY_NOT_FOUND";
    return (
      <QueryError
        error={notFound ? new Error(copy.notFound) : error}
        onRetry={() => void reload()}
      />
    );
  }

  if (!data) {
    return (
      <QueryError
        error={new Error(copy.loadFailed)}
        onRetry={() => void reload()}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1.55fr)_minmax(0,22rem)]">
        <div className="flex flex-col gap-4">
          <Section title={copy.basic.title}>
            <div className="space-y-3">
              <label className="block space-y-1.5" htmlFor={nameId}>
                <span className="text-xs font-medium text-muted">
                  {copy.basic.name}
                </span>
                <input
                  id={nameId}
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={fieldClass}
                  autoComplete="off"
                />
                {nameError ? (
                  <span className="text-xs text-danger">{nameError}</span>
                ) : null}
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-muted">
                  {copy.basic.description}
                </span>
                <textarea
                  rows={4}
                  value={description}
                  maxLength={copy.basic.descriptionMax}
                  onChange={(e) => setDescription(e.target.value)}
                  className={cn(fieldClass, "resize-none")}
                />
                <p className="text-left text-xs tabular-nums text-muted">
                  {description.length}/{copy.basic.descriptionMax}
                </p>
              </label>
            </div>
          </Section>
        </div>

        <div className="sm:sticky sm:top-4 sm:self-start">
          <Section title={copy.settings.title}>
            <div className="space-y-3">
              <FormSelect
                label={copy.settings.parent}
                value={parentId}
                options={parentOptions}
                onChange={setParentId}
              />
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-muted">
                  {copy.settings.sortOrder}
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={sortOrder}
                  onChange={(e) =>
                    setSortOrder(e.target.value.replace(/[^\d-]/g, ""))
                  }
                  className={fieldClass}
                />
              </label>
              {(
                [
                  {
                    key: "active",
                    label: copy.settings.isActive,
                    checked: isActive,
                    toggle: () => setIsActive((v) => !v),
                  },
                  {
                    key: "menu",
                    label: copy.settings.showInMenu,
                    checked: showInMenu,
                    toggle: () => setShowInMenu((v) => !v),
                  },
                  {
                    key: "catalog",
                    label: copy.settings.showInCatalog,
                    checked: showInCatalog,
                    toggle: () => setShowInCatalog((v) => !v),
                  },
                ] as const
              ).map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-inset px-3.5 py-3"
                >
                  <span className="text-sm font-medium text-ink">{row.label}</span>
                  <Switch
                    checked={row.checked}
                    onChange={row.toggle}
                    label={row.label}
                  />
                </div>
              ))}
            </div>
          </Section>
        </div>
      </div>

      <FloatingPageActions className="flex-col sm:flex-row sm:items-center sm:justify-between">
        {() => (
          <>
            <Button
              type="button"
              variant="danger"
              className="order-2 h-10 rounded-full px-4 text-sm sm:order-1"
              disabled={busy}
              onClick={() => setConfirmDelete(true)}
            >
              {copy.actions.delete}
            </Button>
            <div className="contents sm:order-2 sm:flex sm:justify-end sm:gap-2">
              <Button
                type="button"
                variant="outline"
                className="order-3 h-10 rounded-full px-4 text-sm sm:order-none"
                disabled={busy}
                onClick={onCancel}
              >
                {copy.actions.cancel}
              </Button>
              <Button
                type="button"
                variant="accent"
                className="order-1 h-10 rounded-full px-4 text-sm sm:order-none"
                disabled={busy || !dirty}
                loading={saving}
                onClick={() => void onSave()}
              >
                {copy.actions.save}
              </Button>
            </div>
          </>
        )}
      </FloatingPageActions>

      <ConfirmModal
        open={confirmDelete}
        title={copy.confirm.delete.title}
        description={copy.confirm.delete.description}
        confirmLabel={copy.actions.confirm}
        cancelLabel={copy.actions.cancel}
        loading={deleting}
        onConfirm={() => void onDelete()}
        onClose={() => {
          if (!deleting) setConfirmDelete(false);
        }}
      />
    </div>
  );
}
