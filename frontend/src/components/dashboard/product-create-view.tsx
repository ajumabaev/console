"use client";

import {
  Bold,
  Heart,
  Image as ImageIcon,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Trash2,
  Underline,
} from "lucide-react";
import { useId, useRef, useState } from "react";

import {
  FormSelect,
  type FormSelectOption,
} from "@/components/dashboard/form-select";
import { showToast } from "@/components/toast/toast-provider";
import { Button } from "@/components/ui/button";
import { useLocalizedRouter } from "@/components/ui/localized-link";
import type { ProductCreateCopy } from "@/content/dashboard/product-create";
import { ApiError } from "@/lib/api-client";
import { createProduct, fetchCategoriesList } from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import { formatUzs } from "@/lib/format";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { markQueryCacheStale, QUERY_KEYS } from "@/lib/query-cache";
import type { ProductStatus } from "@/types/api";

type ProductCreateViewProps = {
  copy: ProductCreateCopy;
};

type ProductImage = {
  id: string;
  url: string;
};

const fieldClass =
  "w-full rounded-2xl bg-inset px-3.5 py-2.5 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent/40";

const STATUS_ORDER: ProductStatus[] = ["active", "out_of_stock", "archived"];

/** Align with dashboard main: offset by sidebar, max-w 1152px, same horizontal padding. */
const floatingActionsClass =
  "pointer-events-none fixed inset-x-0 bottom-0 z-20 px-4 pb-4 sm:px-5 lg:left-[var(--sidebar-offset,0px)]";

const floatingActionsInnerClass =
  "pointer-events-auto mx-auto flex w-full max-w-[1152px] flex-col-reverse gap-2 rounded-2xl bg-surface px-4 py-3 shadow-[0_8px_28px_rgb(0_0_0/0.10)] dark:shadow-[0_8px_28px_rgb(0_0_0/0.35)] sm:flex-row sm:justify-end";

function Switch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={cn(
        "relative h-7 w-12 shrink-0 rounded-full transition-colors",
        checked ? "bg-accent" : "bg-canvas",
        disabled && "cursor-not-allowed opacity-50",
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
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-2xl bg-surface p-4 sm:p-5", className)}>
      <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">{title}</h2>
      {children}
    </section>
  );
}

function digitsOnly(value: string): string {
  return value.replace(/[^\d]/g, "");
}

export function ProductCreateView({ copy }: ProductCreateViewProps) {
  const router = useLocalizedRouter();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const nameId = useId();
  const skuId = useId();

  const { data: categoriesData } = useCachedQuery(
    QUERY_KEYS.categories,
    () => fetchCategoriesList(),
    { staleMs: 60_000 },
  );

  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [fullDescription, setFullDescription] = useState("");
  const [images, setImages] = useState<ProductImage[]>([]);
  const [price, setPrice] = useState("");
  const [limitedStock, setLimitedStock] = useState(false);
  const [stock, setStock] = useState("0");
  const [showStock, setShowStock] = useState(true);
  const [categoryId, setCategoryId] = useState<string>("");
  const [status, setStatus] = useState<ProductStatus>("active");
  const [recommendations, setRecommendations] = useState(false);
  const [saving, setSaving] = useState<"draft" | "publish" | null>(null);
  const [nameError, setNameError] = useState<string>();
  const [priceError, setPriceError] = useState<string>();

  const categories = categoriesData?.items ?? [];
  const previewPrice = price ? formatUzs(price) : formatUzs("0");

  const categoryOptions: FormSelectOption[] = [
    { value: "", label: copy.visibility.noCategory },
    ...categories.map((item) => ({
      value: String(item.id),
      label: item.name,
    })),
  ];

  const statusOptions: FormSelectOption[] = STATUS_ORDER.map((value) => ({
    value,
    label: copy.visibility.statuses[value],
  }));

  const onPickImages = (files: FileList | null) => {
    if (!files?.length) return;
    const next: ProductImage[] = [];
    Array.from(files)
      .slice(0, 8)
      .forEach((file) => {
        if (!file.type.startsWith("image/")) return;
        next.push({
          id: `${file.name}-${file.size}-${file.lastModified}`,
          url: URL.createObjectURL(file),
        });
      });
    if (next.length) setImages((prev) => [...prev, ...next].slice(0, 12));
  };

  const removeImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((item) => item.id !== id);
    });
  };

  const validate = (): boolean => {
    let ok = true;
    if (!name.trim()) {
      setNameError(copy.validation.nameRequired);
      ok = false;
    } else setNameError(undefined);
    if (!price.trim()) {
      setPriceError(copy.validation.priceRequired);
      ok = false;
    } else setPriceError(undefined);
    return ok;
  };

  const onSubmit = async (mode: "draft" | "publish") => {
    if (saving || !validate()) return;
    setSaving(mode);
    try {
      await createProduct({
        name: name.trim(),
        sku: sku.trim(),
        category_id: categoryId ? Number(categoryId) : null,
        price: price.trim(),
        stock: limitedStock ? Number(stock || "0") : 0,
        status: mode === "draft" ? "archived" : status,
        tone: null,
      });
      markQueryCacheStale(QUERY_KEYS.products);
      showToast(
        mode === "draft" ? copy.toasts.drafted : copy.toasts.published,
        "success",
      );
      router.push("/dashboard/products");
    } catch (error: unknown) {
      const detail =
        error instanceof ApiError
          ? error.detail
          : error instanceof Error
            ? error.message
            : copy.toasts.saveFailed;
      showToast(detail || copy.toasts.saveFailed, "error");
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="flex flex-col gap-4 pb-28">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,22rem)]">
        <div className="flex flex-col gap-4">
          <Section title={copy.basic.title}>
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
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
                <label className="block space-y-1.5" htmlFor={skuId}>
                  <span className="text-xs font-medium text-muted">
                    {copy.basic.sku}
                  </span>
                  <input
                    id={skuId}
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className={fieldClass}
                    autoComplete="off"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-muted">
                  {copy.basic.shortDescription}
                </span>
                <textarea
                  rows={3}
                  value={shortDescription}
                  maxLength={copy.basic.shortMax}
                  onChange={(e) => setShortDescription(e.target.value)}
                  className={cn(fieldClass, "resize-none")}
                />
                <p className="text-left text-xs tabular-nums text-muted">
                  {shortDescription.length}/{copy.basic.shortMax}
                </p>
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-muted">
                  {copy.basic.fullDescription}
                </span>
                <div className="overflow-hidden rounded-2xl bg-inset">
                  <div className="flex flex-wrap gap-1 border-b border-border px-2 py-1.5">
                    {[Bold, Italic, Underline, List, ListOrdered, Link2].map(
                      (Icon, index) => (
                        <button
                          key={index}
                          type="button"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface hover:text-ink"
                          tabIndex={-1}
                          aria-hidden
                        >
                          <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                      ),
                    )}
                  </div>
                  <textarea
                    rows={7}
                    value={fullDescription}
                    maxLength={copy.basic.fullMax}
                    onChange={(e) => setFullDescription(e.target.value)}
                    className="w-full resize-none bg-transparent px-3.5 py-2.5 text-sm text-ink outline-none"
                  />
                </div>
                <p className="text-left text-xs tabular-nums text-muted">
                  {fullDescription.length}/{copy.basic.fullMax}
                </p>
              </div>
            </div>
          </Section>

          <Section title={copy.images.title}>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => {
                onPickImages(e.target.files);
                e.target.value = "";
              }}
            />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {images.map((image, index) => (
                <div
                  key={image.id}
                  className="relative aspect-square overflow-hidden rounded-2xl bg-inset"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={image.url}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                  {index === 0 ? (
                    <span className="absolute left-2 top-2 inline-flex min-h-6 items-center rounded-full bg-accent px-2 text-[11px] font-semibold text-on-accent">
                      {copy.images.mainBadge}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white transition-opacity hover:opacity-90"
                    aria-label={copy.images.remove}
                    onClick={() => removeImage(image.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-inset text-sm font-medium text-muted transition-colors hover:text-ink"
              >
                <ImagePlus className="h-5 w-5" strokeWidth={1.75} />
                {copy.images.add}
              </button>
            </div>
          </Section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title={copy.pricing.title} className="min-w-0">
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-muted">
                    {copy.pricing.price}
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={price}
                      onChange={(e) => setPrice(digitsOnly(e.target.value))}
                      className={cn(fieldClass, "min-w-0 flex-1")}
                    />
                    <span className="shrink-0 text-sm font-medium text-muted">
                      {copy.pricing.currency}
                    </span>
                  </div>
                  {priceError ? (
                    <span className="text-xs text-danger">{priceError}</span>
                  ) : null}
                </div>

                <div className="flex items-center justify-between gap-3 rounded-2xl bg-inset px-3.5 py-3">
                  <span className="text-sm font-medium text-ink">
                    {copy.pricing.limitedStock}
                  </span>
                  <Switch
                    checked={limitedStock}
                    onChange={() => setLimitedStock((v) => !v)}
                    label={copy.pricing.limitedStock}
                  />
                </div>

                <div
                  className={cn(
                    "space-y-3 transition-opacity",
                    !limitedStock && "pointer-events-none opacity-40",
                  )}
                >
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-muted">
                      {copy.pricing.stock}
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={stock}
                      disabled={!limitedStock}
                      onChange={(e) => setStock(digitsOnly(e.target.value))}
                      className={fieldClass}
                    />
                  </label>
                  <div className="flex items-center justify-between gap-3 rounded-2xl bg-inset px-3.5 py-3">
                    <span className="text-sm font-medium text-ink">
                      {copy.pricing.showStock}
                    </span>
                    <Switch
                      checked={showStock}
                      disabled={!limitedStock}
                      onChange={() => setShowStock((v) => !v)}
                      label={copy.pricing.showStock}
                    />
                  </div>
                </div>
              </div>
            </Section>

            <Section title={copy.visibility.title} className="min-w-0">
              <div className="space-y-3">
                <FormSelect
                  label={copy.visibility.category}
                  value={categoryId}
                  options={categoryOptions}
                  onChange={setCategoryId}
                />
                <FormSelect
                  label={copy.visibility.status}
                  value={status}
                  options={statusOptions}
                  onChange={(value) => setStatus(value as ProductStatus)}
                />
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-inset px-3.5 py-3">
                  <span className="text-sm font-medium text-ink">
                    {copy.visibility.recommendations}
                  </span>
                  <Switch
                    checked={recommendations}
                    onChange={() => setRecommendations((v) => !v)}
                    label={copy.visibility.recommendations}
                  />
                </div>
              </div>
            </Section>
          </div>
        </div>

        <div className="xl:sticky xl:top-4 xl:self-start">
          <Section title={copy.preview.title}>
            <div className="overflow-hidden rounded-2xl bg-inset p-3">
              <div className="flex gap-2">
                <div className="aspect-square min-w-0 flex-1 overflow-hidden rounded-xl bg-surface">
                  {images[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={images[0].url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-muted">
                      <ImageIcon className="h-12 w-12" strokeWidth={1.25} aria-hidden />
                      <span className="sr-only">{copy.preview.noImage}</span>
                    </div>
                  )}
                </div>
                {images.length > 1 ? (
                  <div className="flex w-12 shrink-0 flex-col gap-1.5">
                    {images.slice(1, 4).map((image) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={image.id}
                        src={image.url}
                        alt=""
                        className="aspect-square w-full rounded-lg object-cover"
                      />
                    ))}
                  </div>
                ) : null}
              </div>
              <div className="mt-3 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {name.trim() || copy.preview.nameFallback}
                  </p>
                  <p className="mt-1 text-sm font-semibold tabular-nums text-ink">
                    {previewPrice}
                    {copy.preview.currencySuffix}
                  </p>
                </div>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-surface text-muted">
                  <Heart className="h-4 w-4" strokeWidth={1.75} />
                </span>
              </div>
              <Button
                type="button"
                variant="accent"
                className="mt-3 h-10 w-full rounded-full text-sm"
              >
                {copy.preview.addToCart}
              </Button>
            </div>
          </Section>
        </div>
      </div>

      <div className={floatingActionsClass}>
        <div className={floatingActionsInnerClass}>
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
            loading={saving === "publish"}
            onClick={() => void onSubmit("publish")}
          >
            {copy.actions.publish}
          </Button>
        </div>
      </div>
    </div>
  );
}
