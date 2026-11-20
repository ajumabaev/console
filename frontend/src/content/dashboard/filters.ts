import type { Locale } from "@/types/landing";
import type {
  CategorySortKey,
  PeriodKey,
  ProductSortKey,
} from "@/lib/table-filters";

export type FilterCopy = {
  periods: Record<PeriodKey, string>;
  sortLabel: string;
  productSort: Record<ProductSortKey, string>;
  categorySort: Record<CategorySortKey, string>;
  statusPrefix: string;
  categoryAll: string;
  customersAll: string;
  /** ActionSheet headers (not the selected trigger label). */
  sheetPeriod: string;
  sheetStatus: string;
  sheetCategory: string;
  sheetSort: string;
  sheetKind: string;
  sheetAction: string;
};

const filtersCopy: Record<Locale, FilterCopy> = {
  en: {
    periods: {
      "7d": "Last 7 days",
      "30d": "Last 30 days",
      "90d": "Last 90 days",
      all: "All time",
    },
    sortLabel: "Sort",
    productSort: {
      newest: "Newest",
      nameAsc: "Name A–Z",
      nameDesc: "Name Z–A",
      priceAsc: "Price ↑",
      priceDesc: "Price ↓",
      stockDesc: "Stock ↓",
    },
    categorySort: {
      manual: "Manual order",
      nameAsc: "Name A–Z",
      nameDesc: "Name Z–A",
      productsDesc: "Most products",
    },
    statusPrefix: "Status: ",
    categoryAll: "All categories",
    customersAll: "All customers",
    sheetPeriod: "Choose period",
    sheetStatus: "Choose status",
    sheetCategory: "Choose category",
    sheetSort: "Choose sort",
    sheetKind: "Choose type",
    sheetAction: "Choose action",
  },
  ru: {
    periods: {
      "7d": "Последние 7 дней",
      "30d": "Последние 30 дней",
      "90d": "Последние 90 дней",
      all: "За всё время",
    },
    sortLabel: "Сортировка",
    productSort: {
      newest: "Новые",
      nameAsc: "Имя А–Я",
      nameDesc: "Имя Я–А",
      priceAsc: "Цена ↑",
      priceDesc: "Цена ↓",
      stockDesc: "Остаток ↓",
    },
    categorySort: {
      manual: "По порядку",
      nameAsc: "Имя А–Я",
      nameDesc: "Имя Я–А",
      productsDesc: "Больше товаров",
    },
    statusPrefix: "Статус: ",
    categoryAll: "Все категории",
    customersAll: "Все клиенты",
    sheetPeriod: "Выберите период",
    sheetStatus: "Выберите статус",
    sheetCategory: "Выберите категорию",
    sheetSort: "Выберите сортировку",
    sheetKind: "Выберите тип",
    sheetAction: "Выберите действие",
  },
  uz: {
    periods: {
      "7d": "So‘nggi 7 kun",
      "30d": "So‘nggi 30 kun",
      "90d": "So‘nggi 90 kun",
      all: "Butun davr",
    },
    sortLabel: "Saralash",
    productSort: {
      newest: "Yangilari",
      nameAsc: "Nom A–Z",
      nameDesc: "Nom Z–A",
      priceAsc: "Narx ↑",
      priceDesc: "Narx ↓",
      stockDesc: "Qoldiq ↓",
    },
    categorySort: {
      manual: "Qo‘lda tartib",
      nameAsc: "Nom A–Z",
      nameDesc: "Nom Z–A",
      productsDesc: "Ko‘proq mahsulot",
    },
    statusPrefix: "Holat: ",
    categoryAll: "Barcha kategoriyalar",
    customersAll: "Barcha mijozlar",
    sheetPeriod: "Davrni tanlang",
    sheetStatus: "Holatni tanlang",
    sheetCategory: "Kategoriyani tanlang",
    sheetSort: "Saralashni tanlang",
    sheetKind: "Turini tanlang",
    sheetAction: "Amalni tanlang",
  },
};

export function getFilterCopy(locale: Locale): FilterCopy {
  return filtersCopy[locale];
}
