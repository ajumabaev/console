import type { Locale } from "@/types/landing";
import type { ProductStatus } from "@/types/api";

export type ProductEditCopy = {
  title: string;
  titleWithId: string;
  basic: {
    title: string;
    name: string;
    sku: string;
    shortDescription: string;
    shortMax: number;
    fullDescription: string;
    fullMax: number;
  };
  images: {
    title: string;
    add: string;
    mainBadge: string;
    remove: string;
  };
  preview: {
    title: string;
    addToCart: string;
    noImage: string;
    nameFallback: string;
    currencySuffix: string;
  };
  pricing: {
    title: string;
    price: string;
    currency: string;
    limitedStock: string;
    stock: string;
  };
  visibility: {
    title: string;
    category: string;
    noCategory: string;
    status: string;
    statuses: Record<ProductStatus, string>;
    recommendations: string;
  };
  actions: {
    save: string;
    delete: string;
    cancel: string;
    confirm: string;
  };
  confirm: {
    delete: { title: string; description: string };
  };
  validation: {
    nameRequired: string;
    priceRequired: string;
    categoryRequired: string;
    imageRequired: string;
    imageSquare: string;
  };
  toasts: {
    saved: string;
    deleted: string;
    saveFailed: string;
    deleteFailed: string;
  };
  loadFailed: string;
  notFound: string;
};

export const productEditCopy: Record<Locale, ProductEditCopy> = {
  en: {
    title: "Product",
    titleWithId: "Product №{id}",
    basic: {
      title: "Basic information",
      name: "Name",
      sku: "SKU",
      shortDescription: "Short description (optional)",
      shortMax: 160,
      fullDescription: "Full description (optional)",
      fullMax: 4000,
    },
    images: {
      title: "Product images",
      add: "Add photo",
      mainBadge: "Main",
      remove: "Remove image",
    },
    preview: {
      title: "Preview",
      addToCart: "Add to cart",
      noImage: "No photo",
      nameFallback: "Product name",
      currencySuffix: " UZS",
    },
    pricing: {
      title: "Price & quantity",
      price: "Price",
      currency: "UZS",
      limitedStock: "Limited quantity",
      stock: "Stock quantity",
    },
    visibility: {
      title: "Category & visibility",
      category: "Category",
      noCategory: "No category",
      status: "Product status",
      statuses: {
        active: "Published",
        out_of_stock: "Out of stock",
        archived: "Draft / archived",
      },
      recommendations: "Add to recommendations",
    },
    actions: {
      save: "Save",
      delete: "Delete",
      cancel: "Cancel",
      confirm: "Confirm",
    },
    confirm: {
      delete: {
        title: "Delete this product?",
        description: "This action cannot be undone.",
      },
    },
    validation: {
      nameRequired: "Enter a name",
      priceRequired: "Enter a price",
      categoryRequired: "Select a category",
      imageRequired: "Add at least 1 photo",
      imageSquare: "Product photo must be square (1:1)",
    },
    toasts: {
      saved: "Product saved",
      deleted: "Product deleted",
      saveFailed: "Could not save product",
      deleteFailed: "Could not delete product",
    },
    loadFailed: "Could not load product",
    notFound: "Product not found",
  },
  ru: {
    title: "Товар",
    titleWithId: "Товар №{id}",
    basic: {
      title: "Основная информация",
      name: "Название",
      sku: "Артикул",
      shortDescription: "Краткое описание (необязательно)",
      shortMax: 160,
      fullDescription: "Полное описание (необязательно)",
      fullMax: 4000,
    },
    images: {
      title: "Изображения товара",
      add: "Добавить фото",
      mainBadge: "Основное",
      remove: "Удалить фото",
    },
    preview: {
      title: "Предпросмотр",
      addToCart: "В корзину",
      noImage: "Нет фото",
      nameFallback: "Название",
      currencySuffix: " сум",
    },
    pricing: {
      title: "Цена и количество",
      price: "Цена",
      currency: "Сум",
      limitedStock: "Ограниченное количество",
      stock: "Наличие на складе",
    },
    visibility: {
      title: "Категория и видимость",
      category: "Категория",
      noCategory: "Без категории",
      status: "Статус товара",
      statuses: {
        active: "Опубликован",
        out_of_stock: "Нет в наличии",
        archived: "Черновик / архив",
      },
      recommendations: "Добавить в рекомендации",
    },
    actions: {
      save: "Сохранить",
      delete: "Удалить",
      cancel: "Отмена",
      confirm: "Подтвердить",
    },
    confirm: {
      delete: {
        title: "Удалить этот товар?",
        description: "Это действие нельзя отменить.",
      },
    },
    validation: {
      nameRequired: "Укажите название",
      priceRequired: "Укажите цену",
      categoryRequired: "Выберите категорию",
      imageRequired: "Добавьте минимум 1 фото",
      imageSquare: "Фото товара должно быть квадратным (1:1)",
    },
    toasts: {
      saved: "Товар сохранён",
      deleted: "Товар удалён",
      saveFailed: "Не удалось сохранить товар",
      deleteFailed: "Не удалось удалить товар",
    },
    loadFailed: "Не удалось загрузить товар",
    notFound: "Товар не найден",
  },
  uz: {
    title: "Mahsulot",
    titleWithId: "Mahsulot №{id}",
    basic: {
      title: "Asosiy ma’lumot",
      name: "Nomi",
      sku: "Artikul",
      shortDescription: "Qisqa tavsif (ixtiyoriy)",
      shortMax: 160,
      fullDescription: "To‘liq tavsif (ixtiyoriy)",
      fullMax: 4000,
    },
    images: {
      title: "Mahsulot rasmlari",
      add: "Rasm qo‘shish",
      mainBadge: "Asosiy",
      remove: "Rasmni o‘chirish",
    },
    preview: {
      title: "Ko‘rib chiqish",
      addToCart: "Savatga",
      noImage: "Rasm yo‘q",
      nameFallback: "Nomi",
      currencySuffix: " so‘m",
    },
    pricing: {
      title: "Narx va miqdor",
      price: "Narx",
      currency: "So‘m",
      limitedStock: "Cheklangan miqdor",
      stock: "Ombordagi miqdor",
    },
    visibility: {
      title: "Kategoriya va ko‘rinish",
      category: "Kategoriya",
      noCategory: "Kategoriyasiz",
      status: "Mahsulot holati",
      statuses: {
        active: "Nashr qilingan",
        out_of_stock: "Omborida yo‘q",
        archived: "Qoralama / arxiv",
      },
      recommendations: "Tavsiyalarga qo‘shish",
    },
    actions: {
      save: "Saqlash",
      delete: "O‘chirish",
      cancel: "Bekor qilish",
      confirm: "Tasdiqlash",
    },
    confirm: {
      delete: {
        title: "Bu mahsulotni o‘chirasizmi?",
        description: "Bu amalni qaytarib bo‘lmaydi.",
      },
    },
    validation: {
      nameRequired: "Nomini kiriting",
      priceRequired: "Narxni kiriting",
      categoryRequired: "Kategoriyani tanlang",
      imageRequired: "Kamida 1 ta rasm qo‘shing",
      imageSquare: "Mahsulot rasmi kvadrat (1:1) bo‘lishi kerak",
    },
    toasts: {
      saved: "Mahsulot saqlandi",
      deleted: "Mahsulot o‘chirildi",
      saveFailed: "Mahsulotni saqlab bo‘lmadi",
      deleteFailed: "Mahsulotni o‘chirib bo‘lmadi",
    },
    loadFailed: "Mahsulotni yuklab bo‘lmadi",
    notFound: "Mahsulot topilmadi",
  },
};

export function getProductEditCopy(locale: Locale): ProductEditCopy {
  return productEditCopy[locale];
}
