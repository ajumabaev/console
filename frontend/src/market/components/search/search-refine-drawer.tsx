"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { FilterSection } from "@/market/components/search/filter-section";
import { ActionSheet } from "@/market/components/drawers/action-sheet";
import { Button } from "@/market/components/ui/button";
import { CheckRow, RadioRow } from "@/market/components/ui/choice";
import type { NavCategory } from "@/market/lib/catalog";
import { cn } from "@/market/lib/cn";
import { dictionaries } from "@/market/lib/i18n";
import { colorSwatch } from "@/market/lib/product";
import type { SearchSort } from "@/market/lib/search";
import { useClientLocale } from "@/market/lib/use-client-locale";

const SORTS: SearchSort[] = ["recommended", "newest", "price_asc", "price_desc"];

export type SearchRefineValue = {
  sort: SearchSort;
  categories: string[];
  colors: string[];
  sizes: string[];
  inStock: boolean;
};

const EMPTY: SearchRefineValue = {
  sort: "recommended",
  categories: [],
  colors: [],
  sizes: [],
  inStock: false,
};

function toggleValue(list: string[], value: string) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function SearchRefineDrawer({
  open,
  onClose,
  value,
  categories,
  colors,
  colorLabels = {},
  sizes,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  value: SearchRefineValue;
  categories: NavCategory[];
  colors: string[];
  colorLabels?: Record<string, string>;
  sizes: string[];
  onApply: (value: SearchRefineValue) => void;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const [draft, setDraft] = useState<SearchRefineValue>(value);
  const valueRef = useRef(value);
  valueRef.current = value;

  const [openSection, setOpenSection] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const next = valueRef.current;
    setDraft({
      sort: next.sort,
      categories: [...next.categories],
      colors: [...next.colors],
      sizes: [...next.sizes],
      inStock: next.inStock,
    });
    setOpenSection(null);
  }, [open]);

  const toggleSection = (id: string) => {
    setOpenSection((current) => (current === id ? null : id));
  };

  const sortLabel: Record<SearchSort, string> = {
    recommended: t.sortRecommended,
    newest: t.sortNewest,
    price_asc: t.sortPriceAsc,
    price_desc: t.sortPriceDesc,
  };

  const categoryOptions = useMemo(
    () =>
      categories.flatMap((item) => [
        { value: item.slug, label: item.name },
        ...item.children.map((child) => ({ value: child.slug, label: child.name })),
      ]),
    [categories],
  );

  const colorLabel = (value: string) =>
    colorLabels[value] || colorLabels[value.toLowerCase()] || value;

  const dirty =
    draft.sort !== EMPTY.sort ||
    draft.categories.length > 0 ||
    draft.colors.length > 0 ||
    draft.sizes.length > 0 ||
    draft.inStock;

  return (
    <ActionSheet
      open={open}
      title={t.refineTitle}
      onClose={onClose}
      height="min(72dvh, var(--app-height, 100dvh))"
      maxHeight="min(85dvh, var(--app-height, 100dvh))"
      fill
      footer={
        <div className="grid min-w-0 grid-cols-2 gap-3">
          <Button
            variant="secondary"
            className="w-full min-w-0"
            disabled={!dirty}
            onClick={() => setDraft(EMPTY)}
          >
            {t.clearFilters}
          </Button>
          <Button
            variant="primary"
            className="w-full min-w-0"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
          >
            {t.applyFilters}
          </Button>
        </div>
      }
    >
      <div className="flex min-w-0 flex-col gap-2 overflow-x-hidden">
        <FilterSection
          title={t.filterSort}
          selected={[sortLabel[draft.sort]]}
          open={openSection === "sort"}
          onToggle={() => toggleSection("sort")}
        >
          <fieldset className="min-w-0 border-0 p-0">
            <legend className="sr-only">{t.filterSort}</legend>
            {SORTS.map((item) => (
              <RadioRow
                key={item}
                name="search-sort"
                value={item}
                checked={draft.sort === item}
                onChange={(next) => setDraft((current) => ({ ...current, sort: next as SearchSort }))}
              >
                {sortLabel[item]}
              </RadioRow>
            ))}
          </fieldset>
        </FilterSection>

        {categoryOptions.length > 0 ? (
          <FilterSection
            title={t.filterCategory}
            selected={categoryOptions
              .filter((item) => draft.categories.includes(item.value))
              .map((item) => item.label)}
            open={openSection === "category"}
            onToggle={() => toggleSection("category")}
          >
            {categoryOptions.map((item) => (
              <CheckRow
                key={item.value}
                name="search-category"
                checked={draft.categories.includes(item.value)}
                onChange={() =>
                  setDraft((current) => ({
                    ...current,
                    categories: toggleValue(current.categories, item.value),
                  }))
                }
              >
                {item.label}
              </CheckRow>
            ))}
          </FilterSection>
        ) : null}

        {colors.length > 0 ? (
          <FilterSection
            title={t.filterColour}
            selected={draft.colors.map(colorLabel)}
            open={openSection === "colour"}
            onToggle={() => toggleSection("colour")}
          >
            {colors.map((item) => (
              <CheckRow
                key={item}
                name="search-color"
                checked={draft.colors.includes(item)}
                onChange={() =>
                  setDraft((current) => ({ ...current, colors: toggleValue(current.colors, item) }))
                }
              >
                <span className="inline-flex min-w-0 items-center gap-3">
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-ink/20"
                    style={{ backgroundColor: colorSwatch(item) }}
                    aria-hidden
                  />
                  <span className="min-w-0 truncate">{colorLabel(item)}</span>
                </span>
              </CheckRow>
            ))}
          </FilterSection>
        ) : null}

        {sizes.length > 0 ? (
          <FilterSection
            title={t.filterSize}
            selected={draft.sizes}
            open={openSection === "size"}
            onToggle={() => toggleSection("size")}
          >
            {sizes.map((item) => (
              <CheckRow
                key={item}
                name="search-size"
                checked={draft.sizes.includes(item)}
                onChange={() =>
                  setDraft((current) => ({ ...current, sizes: toggleValue(current.sizes, item) }))
                }
              >
                {item}
              </CheckRow>
            ))}
          </FilterSection>
        ) : null}

        <div
          className={cn(
            "overflow-hidden rounded-control border bg-surface",
            draft.inStock ? "border-gold/30" : "border-ink/10",
          )}
        >
          <CheckRow
            name="search-stock"
            className="px-3.5 py-3.5"
            checked={draft.inStock}
            onChange={(inStock) => setDraft((current) => ({ ...current, inStock }))}
          >
            {t.inStockOnly}
          </CheckRow>
        </div>
      </div>
    </ActionSheet>
  );
}
