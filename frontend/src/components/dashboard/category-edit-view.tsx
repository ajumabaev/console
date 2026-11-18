"use client";

import { useEffect, useId, useState } from "react";

import { QueryError } from "@/components/dashboard/query-error";
import { showToast } from "@/components/toast/toast-provider";
import { Button } from "@/components/ui/button";
import { useLocalizedRouter } from "@/components/ui/localized-link";
import { DashboardPageSkeleton } from "@/components/ui/skeleton";
import type { CategoryEditCopy } from "@/content/dashboard/category-edit";
import { ApiError } from "@/lib/api-client";
import {
  deleteCategory,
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

const floatingActionsClass =
  "pointer-events-none fixed inset-x-0 bottom-0 z-20 px-4 pb-4 sm:px-5 lg:left-[var(--sidebar-offset,0px)]";

const floatingActionsInnerClass =
  "pointer-events-auto mx-auto flex w-full max-w-[1152px] flex-col-reverse gap-2 rounded-2xl bg-surface px-4 py-3 shadow-[0_8px_28px_rgb(0_0_0/0.10)] dark:shadow-[0_8px_28px_rgb(0_0_0/0.35)] sm:flex-row sm:items-center sm:justify-between";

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

function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.detail) return error.detail;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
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

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [baselineName, setBaselineName] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [nameError, setNameError] = useState<string>();

  useEffect(() => {
    if (!data) return;
    setName(data.name || "");
    setBaselineName(data.name || "");
    setDescription("");
    setNameError(undefined);
    setConfirmDelete(false);
  }, [data]);

  const busy = saving || deleting;
  const dirty = name.trim() !== baselineName.trim();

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
      const next = await patchCategory(categoryId, { name: name.trim() });
      setBaselineName(next.name || "");
      setName(next.name || "");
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
        showToast(apiErrorMessage(error, copy.toasts.deleteFailed), "error");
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
    <div className="flex flex-col gap-4 pb-28">
      <div className="mx-auto w-full max-w-[42rem]">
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

      {confirmDelete ? (
        <div className={floatingActionsClass}>
          <div className={floatingActionsInnerClass}>
            <p className="px-1 text-sm text-ink sm:max-w-[36rem] sm:px-0">
              {copy.confirm.delete}
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-full px-4 text-sm"
                disabled={busy}
                onClick={() => setConfirmDelete(false)}
              >
                {copy.actions.cancel}
              </Button>
              <Button
                type="button"
                variant="danger"
                className="h-10 rounded-full px-4 text-sm"
                disabled={busy}
                loading={deleting}
                onClick={() => void onDelete()}
              >
                {copy.actions.confirm}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className={floatingActionsClass}>
          <div
            className={cn(
              floatingActionsInnerClass,
              "sm:justify-end",
            )}
          >
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-full px-4 text-sm"
                disabled={busy}
                onClick={onCancel}
              >
                {copy.actions.cancel}
              </Button>
              <Button
                type="button"
                variant="danger"
                className="h-10 rounded-full px-4 text-sm"
                disabled={busy}
                onClick={() => setConfirmDelete(true)}
              >
                {copy.actions.delete}
              </Button>
              <Button
                type="button"
                variant="accent"
                className="h-10 rounded-full px-4 text-sm"
                disabled={busy || !dirty}
                loading={saving}
                onClick={() => void onSave()}
              >
                {copy.actions.save}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
