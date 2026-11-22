import type { Locale } from "@/types/landing";

export type ProductTabKey = "all" | "inStock" | "outOfStock" | "archived";
export type ProductStatusKey = "active" | "outOfStock" | "archived";

export type ProductsPageCopy = {
  export: string;
  addProduct: string;
  searchPlaceholder: string;
  allCategories: string;
  sortNew: string;
  tabs: Record<ProductTabKey, { label: string; count: string }>;
  /** Mobile card header, e.g. "Товар №{id}". */
  cardTitle: string;
  columns: {
    sku: string;
    product: string;
    category: string;
    price: string;
    stock: string;
    status: string;
  };
  stockUnlimited: string;
  statuses: Record<ProductStatusKey, string>;
  currencySuffix: string;
  skuPrefix: string;
  showing: string;
  showingTotal: string;
  empty: { title: string; description: string };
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
    partialDelete: string;
  };
  rows: Array<{
    id: string;
    name: string;
    sku: string;
    category: string;
    price: string;
    stock: number;
    status: ProductStatusKey;
    tone: string;
  }>;
};

export const productsPageCopy: Record<Locale, ProductsPageCopy> = {
  en: {
    export: "Export",
    addProduct: "Add product",
    searchPlaceholder: "Search by name, SKU or category",
    allCategories: "All categories",
    sortNew: "Sort: Newest",
    tabs: {
      all: { label: "All products", count: "32" },
      inStock: { label: "In stock", count: "28" },
      outOfStock: { label: "Out of stock", count: "4" },
      archived: { label: "Archive", count: "6" },
    },
    cardTitle: "Product №{id}",
    columns: {
      sku: "SKU",
      product: "Product",
      category: "Category",
      price: "Price",
      stock: "In stock",
      status: "Status",
    },
    stockUnlimited: "Unlimited",
    statuses: {
      active: "Active",
      outOfStock: "Out of stock",
      archived: "Archived",
    },
    currencySuffix: " UZS",
    skuPrefix: "SKU ",
    showing: "Showing {from}–{to} of {total}",
    showingTotal: "Showing {total}",
    empty: {
      title: "No products found",
      description: "Try another filter or add your first product.",
    },
    selectAll: "Select all",
    selectRow: "Select product",
    rowActions: "Actions",
    actions: {
      delete: "Delete",
      cancel: "Cancel",
      confirm: "Confirm",
    },
    confirm: {
      deleteOne: {
        title: "Delete this product?",
        description: "This action cannot be undone.",
      },
      deleteSelected: {
        title: "Delete selected products?",
        description: "This action cannot be undone.",
      },
    },
    toasts: {
      deleted: "Product deleted",
      deleteFailed: "Could not delete product",
      partialDelete: "Some products were deleted; others could not be removed",
    },
    rows: [
      {
        id: "p1",
        name: "Wireless Headphones Pro",
        sku: "SB-1001",
        category: "Electronics",
        price: "890000",
        stock: 24,
        status: "active",
        tone: "#3b82f6",
      },
      {
        id: "p2",
        name: "Cotton Oversize Hoodie",
        sku: "SB-1002",
        category: "Apparel",
        price: "450000",
        stock: 12,
        status: "active",
        tone: "#22c55e",
      },
      {
        id: "p3",
        name: "Minimal Desk Lamp",
        sku: "SB-1003",
        category: "Home",
        price: "320000",
        stock: 0,
        status: "outOfStock",
        tone: "#f59e0b",
      },
      {
        id: "p4",
        name: "Leather Crossbody Bag",
        sku: "SB-1004",
        category: "Accessories",
        price: "670000",
        stock: 8,
        status: "active",
        tone: "#ef4444",
      },
      {
        id: "p5",
        name: "Sport Running Shoes",
        sku: "SB-1005",
        category: "Footwear",
        price: "1250000",
        stock: 15,
        status: "active",
        tone: "#0ea5e9",
      },
      {
        id: "p6",
        name: "Ceramic Mug Set",
        sku: "SB-1006",
        category: "Home",
        price: "180000",
        stock: 0,
        status: "outOfStock",
        tone: "#84cc16",
      },
      {
        id: "p7",
        name: "Daily Planner 2026",
        sku: "SB-1007",
        category: "Stationery",
        price: "95000",
        stock: 40,
        status: "active",
        tone: "#14b8a6",
      },
      {
        id: "p8",
        name: "Classic Cap",
        sku: "SB-1008",
        category: "Apparel",
        price: "150000",
        stock: 3,
        status: "active",
        tone: "#f97316",
      },
    ],
  },
  ru: {
    export: "Экспорт",
    addProduct: "Добавить товар",
    searchPlaceholder: "Поиск по названию, артикулу или категории",
    allCategories: "Все категории",
    sortNew: "Сортировка: Новые",
    tabs: {
      all: { label: "Все товары", count: "32" },
      inStock: { label: "В наличии", count: "28" },
      outOfStock: { label: "Нет в наличии", count: "4" },
      archived: { label: "Архив", count: "6" },
    },
    cardTitle: "Товар №{id}",
    columns: {
      sku: "Артикул",
      product: "Товар",
      category: "Категория",
      price: "Цена",
      stock: "В наличии",
      status: "Статус",
    },
    stockUnlimited: "Не ограничено",
    statuses: {
      active: "Активен",
      outOfStock: "Нет в наличии",
      archived: "В архиве",
    },
    currencySuffix: " сум",
    skuPrefix: "Арт. ",
    showing: "Показано {from}–{to} из {total}",
    showingTotal: "Показано {total}",
    empty: {
      title: "Товаров не найдено",
      description: "Попробуйте другой фильтр или добавьте первый товар.",
    },
    selectAll: "Выбрать все",
    selectRow: "Выбрать товар",
    rowActions: "Действия",
    actions: {
      delete: "Удалить",
      cancel: "Отмена",
      confirm: "Подтвердить",
    },
    confirm: {
      deleteOne: {
        title: "Удалить этот товар?",
        description: "Это действие нельзя отменить.",
      },
      deleteSelected: {
        title: "Удалить выбранные товары?",
        description: "Это действие нельзя отменить.",
      },
    },
    toasts: {
      deleted: "Товар удалён",
      deleteFailed: "Не удалось удалить товар",
      partialDelete: "Часть товаров удалена; остальные не удалось убрать",
    },
    rows: [
      {
        id: "p1",
        name: "Беспроводные наушники Pro",
        sku: "SB-1001",
        category: "Электроника",
        price: "890000",
        stock: 24,
        status: "active",
        tone: "#3b82f6",
      },
      {
        id: "p2",
        name: "Худи Oversize",
        sku: "SB-1002",
        category: "Одежда",
        price: "450000",
        stock: 12,
        status: "active",
        tone: "#22c55e",
      },
      {
        id: "p3",
        name: "Настольная лампа",
        sku: "SB-1003",
        category: "Дом",
        price: "320000",
        stock: 0,
        status: "outOfStock",
        tone: "#f59e0b",
      },
      {
        id: "p4",
        name: "Сумка через плечо",
        sku: "SB-1004",
        category: "Аксессуары",
        price: "670000",
        stock: 8,
        status: "active",
        tone: "#ef4444",
      },
      {
        id: "p5",
        name: "Кроссовки Running",
        sku: "SB-1005",
        category: "Обувь",
        price: "1250000",
        stock: 15,
        status: "active",
        tone: "#0ea5e9",
      },
      {
        id: "p6",
        name: "Набор кружек",
        sku: "SB-1006",
        category: "Дом",
        price: "180000",
        stock: 0,
        status: "outOfStock",
        tone: "#84cc16",
      },
      {
        id: "p7",
        name: "Ежедневник 2026",
        sku: "SB-1007",
        category: "Канцтовары",
        price: "95000",
        stock: 40,
        status: "active",
        tone: "#14b8a6",
      },
      {
        id: "p8",
        name: "Классическая кепка",
        sku: "SB-1008",
        category: "Одежда",
        price: "150000",
        stock: 3,
        status: "active",
        tone: "#f97316",
      },
    ],
  },
  uz: {
    export: "Eksport",
    addProduct: "Mahsulot qo‘shish",
    searchPlaceholder: "Nom, artikul yoki kategoriya bo‘yicha qidirish",
    allCategories: "Barcha kategoriyalar",
    sortNew: "Saralash: Yangilar",
    tabs: {
      all: { label: "Barcha mahsulotlar", count: "32" },
      inStock: { label: "Omborda", count: "28" },
      outOfStock: { label: "Tugagan", count: "4" },
      archived: { label: "Arxiv", count: "6" },
    },
    cardTitle: "Mahsulot №{id}",
    columns: {
      sku: "Artikul",
      product: "Mahsulot",
      category: "Kategoriya",
      price: "Narx",
      stock: "Omborda",
      status: "Holat",
    },
    stockUnlimited: "Cheksiz",
    statuses: {
      active: "Faol",
      outOfStock: "Tugagan",
      archived: "Arxivda",
    },
    currencySuffix: " so‘m",
    skuPrefix: "Art. ",
    showing: "{total} dan {from}–{to} ko‘rsatilmoqda",
    showingTotal: "Ko‘rsatilmoqda: {total}",
    empty: {
      title: "Mahsulot topilmadi",
      description: "Boshqa filtrni sinab ko‘ring yoki birinchi mahsulotni qo‘shing.",
    },
    selectAll: "Barchasini tanlash",
    selectRow: "Mahsulotni tanlash",
    rowActions: "Amallar",
    actions: {
      delete: "O‘chirish",
      cancel: "Bekor qilish",
      confirm: "Tasdiqlash",
    },
    confirm: {
      deleteOne: {
        title: "Bu mahsulotni o‘chirasizmi?",
        description: "Bu amalni qaytarib bo‘lmaydi.",
      },
      deleteSelected: {
        title: "Tanlangan mahsulotlarni o‘chirasizmi?",
        description: "Bu amalni qaytarib bo‘lmaydi.",
      },
    },
    toasts: {
      deleted: "Mahsulot o‘chirildi",
      deleteFailed: "Mahsulotni o‘chirib bo‘lmadi",
      partialDelete: "Baʼzi mahsulotlar o‘chirildi; qolganlari o‘chirilmadi",
    },
    rows: [
      {
        id: "p1",
        name: "Simsiz quloqchin Pro",
        sku: "SB-1001",
        category: "Elektronika",
        price: "890000",
        stock: 24,
        status: "active",
        tone: "#3b82f6",
      },
      {
        id: "p2",
        name: "Oversize hoodie",
        sku: "SB-1002",
        category: "Kiyim",
        price: "450000",
        stock: 12,
        status: "active",
        tone: "#22c55e",
      },
      {
        id: "p3",
        name: "Stol chirog‘i",
        sku: "SB-1003",
        category: "Uy",
        price: "320000",
        stock: 0,
        status: "outOfStock",
        tone: "#f59e0b",
      },
      {
        id: "p4",
        name: "Charm sumka",
        sku: "SB-1004",
        category: "Aksessuarlar",
        price: "670000",
        stock: 8,
        status: "active",
        tone: "#ef4444",
      },
      {
        id: "p5",
        name: "Yugurish krossovkasi",
        sku: "SB-1005",
        category: "Poyabzal",
        price: "1250000",
        stock: 15,
        status: "active",
        tone: "#0ea5e9",
      },
      {
        id: "p6",
        name: "Krujka to‘plami",
        sku: "SB-1006",
        category: "Uy",
        price: "180000",
        stock: 0,
        status: "outOfStock",
        tone: "#84cc16",
      },
      {
        id: "p7",
        name: "Kundalik 2026",
        sku: "SB-1007",
        category: "Kantselyariya",
        price: "95000",
        stock: 40,
        status: "active",
        tone: "#14b8a6",
      },
      {
        id: "p8",
        name: "Klassik kepka",
        sku: "SB-1008",
        category: "Kiyim",
        price: "150000",
        stock: 3,
        status: "active",
        tone: "#f97316",
      },
    ],
  },
};

export function getProductsPageCopy(locale: Locale): ProductsPageCopy {
  return productsPageCopy[locale];
}
