"use client";

import {
  Bold,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Trash2,
  Underline,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { ConfirmModal } from "@/components/dashboard/confirm-modal";
import {
  dashboardScrollBleedBottomInnerClass,
  dashboardScrollBleedBottomOuterClass,
  dashboardScrollBleedInnerClass,
  dashboardScrollBleedOuterClass,
  dashboardScrollHideBarClass,
} from "@/components/dashboard/dashboard-toolbar";
import { FloatingPageActions } from "@/components/dashboard/floating-page-actions";
import {
  FormSelect,
  type FormSelectOption,
} from "@/components/dashboard/form-select";
import { ProductPreviewGallery } from "@/components/dashboard/product-preview-gallery";
import { QueryError } from "@/components/dashboard/query-error";
import { showToast } from "@/components/toast/toast-provider";
import { Button } from "@/components/ui/button";
import { useLocalizedRouter } from "@/components/ui/localized-link";
import {
  UNLIMITED_STOCK_SENTINEL,
  isUnlimitedProductStock,
} from "@/lib/product-stock";
import { DashboardPageSkeleton } from "@/components/ui/skeleton";
import type { ProductEditCopy } from "@/content/dashboard/product-edit";
import { ApiError } from "@/lib/api-client";
import { apiErrorMessage } from "@/lib/api-error-message";
import {
  deleteProduct,
  fetchCategoriesList,
  fetchProduct,
  patchProduct,
} from "@/lib/api-queries";
import { prepareProductCoverFile } from "@/lib/image-square";
import {
  enqueueProductCoverUpload,
  isCoverUploading,
  resolveCoverMediaId,
  type ProductCoverImage,
} from "@/lib/product-cover-upload";
import { cn } from "@/lib/cn";
import { formatUzs } from "@/lib/format";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { useOverflowWheelScroll } from "@/lib/hooks/use-overflow-wheel-scroll";
import { markQueryCacheStale, QUERY_KEYS } from "@/lib/query-cache";
import type { ProductStatus } from "@/types/api";

type ProductEditViewProps = {
  copy: ProductEditCopy;
  productId: number;
};

type ProductImage = ProductCoverImage;

const fieldClass =
  "w-full rounded-2xl bg-inset px-3.5 py-2.5 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent/40";

const STATUS_ORDER: ProductStatus[] = ["active", "out_of_stock", "archived"];

type ProductBaseline = {
  name: string;
  price: string;
  limitedStock: boolean;
  stock: string;
  categoryId: string;
  status: ProductStatus;
  shortDescription: string;
  fullDescription: string;
  recommendations: boolean;
  imageIds: string;
};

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
  bodyClassName,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section
      className={cn(
        "flex flex-col rounded-2xl bg-surface p-4 sm:p-5",
        className,
      )}
    >
      <h2 className="mb-4 shrink-0 text-sm font-semibold text-ink sm:text-base">
        {title}
      </h2>
      <div className={cn("min-h-0 flex-1", bodyClassName)}>{children}</div>
    </section>
  );
}

function digitsOnly(value: string): string {
  return value.replace(/[^\d]/g, "");
}

export function ProductEditView({ copy, productId }: ProductEditViewProps) {
  const router = useLocalizedRouter();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const coverUploadInflightRef = useRef(new Map<string, Promise<string>>());
  const imagesScrollRef = useRef<HTMLDivElement>(null);
  const nameId = useId();
  const skuId = useId();
  useOverflowWheelScroll(imagesScrollRef);

  const {
    data,
    loading,
    error,
    reload,
  } = useCachedQuery(
    QUERY_KEYS.product(productId),
    () => fetchProduct(productId),
    { staleMs: 45_000 },
  );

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
  const [categoryId, setCategoryId] = useState<string>("");
  const [status, setStatus] = useState<ProductStatus>("active");
  const [recommendations, setRecommendations] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [baseline, setBaseline] = useState<ProductBaseline | null>(null);
  const [nameError, setNameError] = useState<string>();
  const [priceError, setPriceError] = useState<string>();
  const [imagesError, setImagesError] = useState<string>();

  useEffect(() => {
    if (!data) return;
    const nextName = data.name || "";
    const nextSku = data.sku || "";
    const nextPrice = data.price || "";
    const rawStock = data.stock ?? 0;
    const nextLimited = !isUnlimitedProductStock(rawStock);
    const nextStock = String(nextLimited ? rawStock : 0);
    const nextCategory =
      data.category_id != null ? String(data.category_id) : "";
    const nextStatus = data.status || "active";
    const coverUrl = (data.cover_url || "").trim();
    const nextImages: ProductImage[] = coverUrl
      ? [{ id: `cover-${data.id}`, url: coverUrl, mediaId: "existing" }]
      : [];
    setName(nextName);
    setSku(nextSku);
    setPrice(nextPrice);
    setStock(nextStock);
    setLimitedStock(nextLimited);
    setCategoryId(nextCategory);
    setStatus(nextStatus);
    const nextShort = data.subtitle || "";
    const nextFull = data.description || "";
    const nextFeatured = Boolean(data.is_featured);
    setShortDescription(nextShort);
    setFullDescription(nextFull);
    setImages(nextImages);
    setRecommendations(nextFeatured);
    setNameError(undefined);
    setPriceError(undefined);
    setImagesError(undefined);
    setConfirmDelete(false);
    setBaseline({
      name: nextName,
      price: nextPrice,
      limitedStock: nextLimited,
      stock: nextStock,
      categoryId: nextCategory,
      status: nextStatus,
      shortDescription: nextShort,
      fullDescription: nextFull,
      recommendations: nextFeatured,
      imageIds: nextImages.map((item) => item.id).join("|"),
    });
  }, [data]);

  const categories = categoriesData?.items ?? [];
  const previewPrice = price ? formatUzs(price) : formatUzs("0");
  const coverUploading = isCoverUploading(images, coverUploadInflightRef.current);
  const busy = saving || deleting || coverUploading;

  const dirty = useMemo(() => {
    if (!baseline) return false;
    return (
      name.trim() !== baseline.name.trim() ||
      price !== baseline.price ||
      limitedStock !== baseline.limitedStock ||
      (limitedStock ? stock : "0") !==
        (baseline.limitedStock ? baseline.stock : "0") ||
      categoryId !== baseline.categoryId ||
      status !== baseline.status ||
      shortDescription !== baseline.shortDescription ||
      fullDescription !== baseline.fullDescription ||
      recommendations !== baseline.recommendations ||
      images.map((item) => item.id).join("|") !== baseline.imageIds
    );
  }, [
    baseline,
    name,
    price,
    limitedStock,
    stock,
    categoryId,
    status,
    shortDescription,
    fullDescription,
    recommendations,
    images,
  ]);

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

  const patchCoverImage = (imageId: string, patch: Partial<ProductCoverImage>) => {
    setImages((prev) =>
      prev.map((item) => (item.id === imageId ? { ...item, ...patch } : item)),
    );
  };

  const onPickImages = (files: FileList | null) => {
    if (!files?.length) return;
    void (async () => {
      const candidates = Array.from(files)
        .slice(0, 8)
        .filter((file) => file.type.startsWith("image/"));
      const next: ProductImage[] = [];
      for (const [index, file] of candidates.entries()) {
        try {
          const cropped = await prepareProductCoverFile(file);
          const id =
            typeof crypto !== "undefined" && "randomUUID" in crypto
              ? crypto.randomUUID()
              : `${file.name}-${file.size}-${file.lastModified}-${Date.now()}-${index}`;
          next.push({
            id,
            url: URL.createObjectURL(cropped),
            file: cropped,
          });
          enqueueProductCoverUpload(
            id,
            cropped,
            coverUploadInflightRef.current,
            patchCoverImage,
          );
        } catch {
          /* skip unreadable image */
        }
      }
      if (next.length) {
        setImages((prev) => [...prev, ...next].slice(0, 12));
        setImagesError(undefined);
      }
    })();
  };

  const removeImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.url.startsWith("blob:")) URL.revokeObjectURL(target.url);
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
    if (images.length < 1) {
      setImagesError(copy.validation.imageRequired);
      ok = false;
    } else setImagesError(undefined);
    return ok;
  };

  const onCancel = () => {
    router.push("/dashboard/products");
  };

  const onSave = async () => {
    if (busy || !dirty || !validate()) return;
    setSaving(true);
    try {
      const cover = images[0];
      if (!cover) {
        setImagesError(copy.validation.imageRequired);
        setSaving(false);
        return;
      }
      if (cover.uploadStatus === "error") {
        showToast(copy.toasts.saveFailed, "error");
        setSaving(false);
        return;
      }
      const coverMediaId = await resolveCoverMediaId(cover, coverUploadInflightRef.current);
      await patchProduct(productId, {
        name: name.trim(),
        category_id: categoryId ? Number(categoryId) : null,
        price: price.trim(),
        stock: limitedStock ? Number(stock || "0") : UNLIMITED_STOCK_SENTINEL,
        status,
        subtitle: shortDescription.trim(),
        description: fullDescription.trim(),
        is_featured: recommendations,
        ...(coverMediaId ? { cover_media_id: coverMediaId } : {}),
      });
      markQueryCacheStale(QUERY_KEYS.products);
      markQueryCacheStale(QUERY_KEYS.product(productId));
      markQueryCacheStale(QUERY_KEYS.categories);
      showToast(copy.toasts.saved, "success");
      router.push("/dashboard/products");
    } catch (error: unknown) {
      showToast(apiErrorMessage(error, copy.toasts.saveFailed), "error");
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    if (busy) return;
    setDeleting(true);
    try {
      await deleteProduct(productId);
      markQueryCacheStale(QUERY_KEYS.products);
      markQueryCacheStale(QUERY_KEYS.product(productId));
      markQueryCacheStale(QUERY_KEYS.categories);
      showToast(copy.toasts.deleted, "success");
      router.push("/dashboard/products");
    } catch {
      showToast(copy.toasts.deleteFailed, "error");
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  if (loading && !data) {
    return <DashboardPageSkeleton label="Loading product" />;
  }

  if (error && !data) {
    const notFound =
      error instanceof ApiError &&
      (error.code === "PRODUCT_NOT_FOUND" || error.status === 404);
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

  const renderImagesSection = (className?: string) => (
    <Section
      title={copy.images.title}
      className={cn("h-full min-h-0 min-w-0 overflow-hidden", className)}
      bodyClassName="flex flex-col"
    >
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
      {/* Bleed L/R/B like filter chips — scroll track to card edges, pad inside. */}
      <div
        className={cn(
          "min-h-0",
          dashboardScrollBleedOuterClass,
          dashboardScrollBleedBottomOuterClass,
          "sm:relative sm:flex-1 xl:flex-none",
        )}
      >
        <div
          ref={imagesScrollRef}
          className={cn(
            "overscroll-contain",
            dashboardScrollHideBarClass,
            dashboardScrollBleedInnerClass,
            dashboardScrollBleedBottomInnerClass,
            // mobile: one row, overflow-x
            "overflow-x-auto overflow-y-hidden",
            // sm–lg: fill locked height, overflow-y
            "sm:absolute sm:inset-0 sm:overflow-x-hidden sm:overflow-y-auto",
            // xl: in-flow again, overflow-x
            "xl:static xl:overflow-x-auto xl:overflow-y-hidden",
          )}
        >
          <div
            className={cn(
              "grid gap-3",
              "grid-flow-col auto-cols-[calc((100%-0.75rem)/2)]",
              "sm:grid-flow-row sm:auto-cols-auto sm:grid-cols-2",
              "xl:grid-flow-col xl:grid-cols-none xl:auto-cols-[calc((100%-2.25rem)/4)]",
            )}
          >
            {images.map((image, index) => (
              <div
                key={image.id}
                className="relative aspect-square w-full overflow-hidden rounded-2xl bg-inset"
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
                {image.uploadStatus === "uploading" ? (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-xs font-semibold text-white">
                    …
                  </span>
                ) : null}
                {image.uploadStatus === "error" ? (
                  <span className="absolute inset-x-2 bottom-2 rounded-lg bg-danger/90 px-2 py-1 text-center text-[10px] font-semibold text-white">
                    Upload failed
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
              className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-inset text-sm font-medium text-muted transition-colors hover:text-ink"
            >
              <ImagePlus className="h-5 w-5" strokeWidth={1.75} />
              {copy.images.add}
            </button>
          </div>
        </div>
      </div>
      {imagesError ? (
        <p className="mt-2 text-xs text-danger">{imagesError}</p>
      ) : null}
    </Section>
  );

  const renderPreviewSection = (className?: string) => (
    <Section title={copy.preview.title} className={cn("h-full min-w-0", className)}>
      <div className="overflow-hidden rounded-2xl bg-inset p-3">
        <ProductPreviewGallery
          images={images}
          emptyLabel={copy.preview.noImage}
        />
        <div className="mt-3 min-w-0">
          <p className="truncate text-sm font-semibold text-ink">
            {name.trim() || copy.preview.nameFallback}
          </p>
          <p className="mt-1 text-sm font-semibold tabular-nums text-ink">
            {previewPrice}
            {copy.preview.currencySuffix}
          </p>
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
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 xl:grid xl:grid-cols-[minmax(0,1.55fr)_minmax(0,22rem)] xl:items-start">
        <Section title={copy.basic.title} className="xl:col-start-1">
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
              <div className="block space-y-1.5">
                <span className="text-xs font-medium text-muted">
                  {copy.basic.sku}
                </span>
                <div
                  id={skuId}
                  className={cn(fieldClass, "min-h-[2.625rem] opacity-80")}
                >
                  {sku || "—"}
                </div>
              </div>
            </div>

            {/* sm only: side-by-side; desktop/mobile: stacked, short first */}
            <div className="grid gap-3 sm:grid-cols-2 sm:items-stretch lg:grid-cols-1">
              <div className="flex min-h-0 flex-col space-y-1.5">
                <span className="text-xs font-medium text-muted">
                  {copy.basic.shortDescription}
                </span>
                <div className="flex min-h-[13.5rem] flex-1 flex-col overflow-hidden rounded-2xl bg-inset">
                  <textarea
                    rows={7}
                    value={shortDescription}
                    maxLength={copy.basic.shortMax}
                    onChange={(e) => setShortDescription(e.target.value)}
                    className="min-h-0 flex-1 resize-none bg-transparent px-3.5 py-2.5 text-sm text-ink outline-none"
                  />
                </div>
                <p className="text-left text-xs tabular-nums text-muted">
                  {shortDescription.length}/{copy.basic.shortMax}
                </p>
              </div>

              <div className="flex min-h-0 flex-col space-y-1.5">
                <span className="text-xs font-medium text-muted">
                  {copy.basic.fullDescription}
                </span>
                <div className="flex min-h-[13.5rem] flex-1 flex-col overflow-hidden rounded-2xl bg-inset">
                  <div className="flex shrink-0 flex-wrap gap-1 border-b border-border px-2 py-1.5">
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
                    rows={6}
                    value={fullDescription}
                    maxLength={copy.basic.fullMax}
                    onChange={(e) => setFullDescription(e.target.value)}
                    className="min-h-0 flex-1 resize-none bg-transparent px-3.5 py-2.5 text-sm text-ink outline-none"
                  />
                </div>
                <p className="text-left text-xs tabular-nums text-muted">
                  {fullDescription.length}/{copy.basic.fullMax}
                </p>
              </div>
            </div>
          </div>
        </Section>

        {/* sm–lg: preview beside images; mobile preview is last (below) */}
        <div className="grid gap-4 sm:grid-cols-2 sm:items-stretch xl:col-start-1 xl:grid-cols-1">
          <div className="min-h-0 min-w-0 sm:h-0 sm:min-h-full xl:h-auto xl:min-h-0">
            {renderImagesSection()}
          </div>
          <div className="hidden min-w-0 sm:block xl:hidden">
            {renderPreviewSection()}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 sm:items-stretch xl:col-start-1">
          <Section title={copy.pricing.title} className="min-w-0 h-full">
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
                  "transition-opacity",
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
              </div>
            </div>
          </Section>

          <Section title={copy.visibility.title} className="min-w-0 h-full">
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

        {/* Mobile: preview at the very end */}
        <div className="min-w-0 sm:hidden">{renderPreviewSection()}</div>

        <div className="hidden xl:sticky xl:top-4 xl:col-start-2 xl:row-start-1 xl:row-span-3 xl:block xl:self-start">
          {renderPreviewSection()}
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
