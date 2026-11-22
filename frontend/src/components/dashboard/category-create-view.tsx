"use client";

import { useId, useMemo, useState } from "react";

import { FloatingPageActions } from "@/components/dashboard/floating-page-actions";
import { FormSelect } from "@/components/dashboard/form-select";
import { showToast } from "@/components/toast/toast-provider";
import { Button } from "@/components/ui/button";
import { useLocalizedRouter } from "@/components/ui/localized-link";
import type { CategoryCreateCopy } from "@/content/dashboard/category-create";
import { ApiError } from "@/lib/api-client";
import { apiErrorMessage } from "@/lib/api-error-message";
import { createCategory, fetchCategoriesList } from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { markQueryCacheStale, QUERY_KEYS } from "@/lib/query-cache";

type CategoryCreateViewProps = {
  copy: CategoryCreateCopy;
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

export function CategoryCreateView({ copy }: CategoryCreateViewProps) {
  const router = useLocalizedRouter();
  const nameId = useId();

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
  const [saving, setSaving] = useState<"draft" | "create" | null>(null);
  const [nameError, setNameError] = useState<string>();

  const categories = categoriesData?.items ?? [];
  const parentOptions = useMemo(
    () => [
      { value: "", label: copy.settings.parentNone },
      ...categories.map((item) => ({
        value: String(item.id),
        label: item.name,
      })),
    ],
    [categories, copy.settings.parentNone],
  );

  const onSubmit = async (mode: "draft" | "create") => {
    if (saving) return;
    if (!name.trim()) {
      setNameError(copy.validation.nameRequired);
      return;
    }
    setNameError(undefined);
    setSaving(mode);
    try {
      await createCategory({
        name: name.trim(),
        is_active: mode === "draft" ? false : isActive,
        sort_order: Number(sortOrder || "0"),
        description: description.trim(),
        parent_id: parentId ? Number(parentId) : null,
      });
      markQueryCacheStale(QUERY_KEYS.categories);
      showToast(
        mode === "draft" ? copy.toasts.drafted : copy.toasts.created,
        "success",
      );
      router.push("/dashboard/categories");
    } catch (error: unknown) {
      if (error instanceof ApiError && error.code === "CATEGORY_NAME_TAKEN") {
        showToast(copy.toasts.nameTaken, "error");
      } else {
        showToast(apiErrorMessage(error, copy.toasts.saveFailed), "error");
      }
    } finally {
      setSaving(null);
    }
  };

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

      <FloatingPageActions className="flex-col-reverse sm:flex-row sm:justify-end">
        {() => (
          <>
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-full px-4 text-sm"
              disabled={saving !== null}
              onClick={() => router.push("/dashboard/categories")}
            >
              {copy.actions.cancel}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-full px-4 text-sm"
              disabled={saving !== null}
              loading={saving === "draft"}
              onClick={() => void onSubmit("draft")}
            >
              {copy.actions.saveDraft}
            </Button>
            <Button
              type="button"
              variant="accent"
              className="h-10 rounded-full px-4 text-sm"
              disabled={saving !== null}
              loading={saving === "create"}
              onClick={() => void onSubmit("create")}
            >
              {copy.actions.create}
            </Button>
          </>
        )}
      </FloatingPageActions>
    </div>
  );
}
