import type { Locale } from "@/types/landing";

export type CategoryStatusKey = "active" | "inactive";

export type CategoriesPageCopy = {
  searchPlaceholder: string;
  sortOrder: string;
  addCategory: string;
  showing: string;
  showingTotal: string;
  empty: { title: string; description: string };
  /** Mobile card header, e.g. "Категория №{id}". */
  cardTitle: string;
  columns: {
    category: string;
    products: string;
    status: string;
  };
  statuses: Record<CategoryStatusKey, string>;
  selectAll: string;
  selectRow: string;
  rowActions: string;
  actions: {
    delete: string;
    cancel: string;
    confirm: string;
  };
  confirm: {
    deleteOne: { title: string; description: string };
    deleteSelected: { title: string; description: string };
  };
  toasts: {
    deleted: string;
    deleteFailed: string;
    notEmpty: string;
    partialDelete: string;
  };
  rows: Array<{
    id: string;
    name: string;
    productsLabel: string;
    status: CategoryStatusKey;
  }>;
};

export const categoriesPageCopy: Record<Locale, CategoriesPageCopy> = {
  en: {
    searchPlaceholder: "Search by category name",
    sortOrder: "Sort: Newest",
    addCategory: "Add category",
    showing: "Showing {from}–{to} of {total}",
    showingTotal: "Showing {total}",
    empty: {
      title: "No categories found",
      description: "Create a category to organize your products.",
    },
    cardTitle: "Category №{id}",
    columns: {
      category: "Category",
      products: "Products",
      status: "Status",
    },
    statuses: {
      active: "Active",
      inactive: "Inactive",
    },
    selectAll: "Select all",
    selectRow: "Select category",
    rowActions: "Actions",
    actions: {
      delete: "Delete",
      cancel: "Cancel",
      confirm: "Confirm",
    },
    confirm: {
      deleteOne: {
        title: "Delete this category?",
        description: "This action cannot be undone.",
      },
      deleteSelected: {
        title: "Delete selected categories?",
        description: "This action cannot be undone.",
      },
    },
    toasts: {
      deleted: "Category deleted",
      deleteFailed: "Could not delete category",
      notEmpty: "Remove products from this category before deleting",
      partialDelete: "Some categories were deleted; others still have products",
    },
    rows: [
      { id: "c1", name: "Headphones", productsLabel: "6 products", status: "active" },
      { id: "c2", name: "Watches", productsLabel: "4 products", status: "active" },
      { id: "c3", name: "Sneakers", productsLabel: "5 products", status: "active" },
      { id: "c4", name: "Hoodies", productsLabel: "3 products", status: "active" },
      { id: "c5", name: "Bags", productsLabel: "4 products", status: "active" },
      { id: "c6", name: "T-shirts", productsLabel: "7 products", status: "active" },
      { id: "c7", name: "Earbuds", productsLabel: "2 products", status: "active" },
      { id: "c8", name: "Archive", productsLabel: "1 product", status: "inactive" },
    ],
  },
  ru: {
    searchPlaceholder: "Поиск по названию категории",
    sortOrder: "Сортировка: Новые",
    addCategory: "Добавить категорию",
    showing: "Показано {from}–{to} из {total}",
    showingTotal: "Показано {total}",
    empty: {
      title: "Категорий не найдено",
      description: "Создайте категорию, чтобы упорядочить товары.",
    },
    cardTitle: "Категория №{id}",
    columns: {
      category: "Категория",
      products: "Товары",
      status: "Статус",
    },
    statuses: {
      active: "Активна",
      inactive: "Неактивна",
    },
    selectAll: "Выбрать все",
    selectRow: "Выбрать категорию",
    rowActions: "Действия",
    actions: {
      delete: "Удалить",
      cancel: "Отмена",
      confirm: "Подтвердить",
    },
    confirm: {
      deleteOne: {
        title: "Удалить эту категорию?",
        description: "Это действие нельзя отменить.",
      },
      deleteSelected: {
        title: "Удалить выбранные категории?",
        description: "Это действие нельзя отменить.",
      },
    },
    toasts: {
      deleted: "Категория удалена",
      deleteFailed: "Не удалось удалить категорию",
      notEmpty: "Сначала удалите товары из этой категории",
      partialDelete: "Часть категорий удалена; в остальных ещё есть товары",
    },
    rows: [
      { id: "c1", name: "Наушники", productsLabel: "6 товаров", status: "active" },
      { id: "c2", name: "Часы", productsLabel: "4 товара", status: "active" },
      { id: "c3", name: "Кроссовки", productsLabel: "5 товаров", status: "active" },
      { id: "c4", name: "Худи", productsLabel: "3 товара", status: "active" },
      { id: "c5", name: "Рюкзаки", productsLabel: "4 товара", status: "active" },
      { id: "c6", name: "Футболки", productsLabel: "7 товаров", status: "active" },
      { id: "c7", name: "Наушники TWS", productsLabel: "2 товара", status: "active" },
      { id: "c8", name: "Архив", productsLabel: "1 товар", status: "inactive" },
    ],
  },
  uz: {
    searchPlaceholder: "Kategoriya nomi bo‘yicha qidirish",
    sortOrder: "Saralash: Yangilari",
    addCategory: "Kategoriya qo‘shish",
    showing: "{total} dan {from}–{to} ko‘rsatilmoqda",
    showingTotal: "Ko‘rsatilmoqda: {total}",
    empty: {
      title: "Kategoriya topilmadi",
      description: "Mahsulotlarni tartiblash uchun kategoriya yarating.",
    },
    cardTitle: "Kategoriya №{id}",
    columns: {
      category: "Kategoriya",
      products: "Mahsulotlar",
      status: "Holat",
    },
    statuses: {
      active: "Faol",
      inactive: "Nofaol",
    },
    selectAll: "Barchasini tanlash",
    selectRow: "Kategoriyani tanlash",
    rowActions: "Amallar",
    actions: {
      delete: "O‘chirish",
      cancel: "Bekor qilish",
      confirm: "Tasdiqlash",
    },
    confirm: {
      deleteOne: {
        title: "Bu kategoriyani o‘chirasizmi?",
        description: "Bu amalni qaytarib bo‘lmaydi.",
      },
      deleteSelected: {
        title: "Tanlangan kategoriyalarni o‘chirasizmi?",
        description: "Bu amalni qaytarib bo‘lmaydi.",
      },
    },
    toasts: {
      deleted: "Kategoriya o‘chirildi",
      deleteFailed: "Kategoriyani o‘chirib bo‘lmadi",
      notEmpty: "O‘chirishdan oldin mahsulotlarni kategoriyadan olib tashlang",
      partialDelete: "Baʼzi kategoriyalar o‘chirildi; qolganlarida mahsulot bor",
    },
    rows: [
      { id: "c1", name: "Quloqchinlar", productsLabel: "6 ta mahsulot", status: "active" },
      { id: "c2", name: "Soatlar", productsLabel: "4 ta mahsulot", status: "active" },
      { id: "c3", name: "Krossovkalar", productsLabel: "5 ta mahsulot", status: "active" },
      { id: "c4", name: "Hoodie", productsLabel: "3 ta mahsulot", status: "active" },
      { id: "c5", name: "Ryukzaklar", productsLabel: "4 ta mahsulot", status: "active" },
      { id: "c6", name: "Futbolkalar", productsLabel: "7 ta mahsulot", status: "active" },
      { id: "c7", name: "TWS quloqchin", productsLabel: "2 ta mahsulot", status: "active" },
      { id: "c8", name: "Arxiv", productsLabel: "1 ta mahsulot", status: "inactive" },
    ],
  },
};

export function getCategoriesPageCopy(locale: Locale): CategoriesPageCopy {
  return categoriesPageCopy[locale];
}
