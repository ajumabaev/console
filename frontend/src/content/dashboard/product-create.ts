import type { Locale } from "@/types/landing";
import type { ProductStatus } from "@/types/api";

export type ProductCreateCopy = {
  title: string;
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
    cancel: string;
    saveDraft: string;
    publish: string;
  };
  validation: {
    nameRequired: string;
    priceRequired: string;
    categoryRequired: string;
    imageRequired: string;
    imageSquare: string;
  };
  toasts: {
    published: string;
    drafted: string;
    saveFailed: string;
  };
};

export const productCreateCopy: Record<Locale, ProductCreateCopy> = {
  en: {
    title: "Create product",
    basic: {
      title: "Basic information",
      name: "Name",
      sku: "SKU (optional)",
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
      cancel: "Cancel",
      saveDraft: "Save as draft",
      publish: "Publish",
    },
    validation: {
      nameRequired: "Enter a name",
      priceRequired: "Enter a price",
      categoryRequired: "Select a category",
      imageRequired: "Add at least 1 photo",
      imageSquare: "Product photo must be square (1:1)",
    },
    toasts: {
      published: "Product published",
      drafted: "Saved as draft",
      saveFailed: "Could not save product",
    },
  },
  ru: {
    title: "Создать товар",
    basic: {
      title: "Основная информация",
      name: "Название",
      sku: "Артикул (необязательно)",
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
      cancel: "Отмена",
      saveDraft: "Сохранить в черновик",
      publish: "Опубликовать",
    },
    validation: {
      nameRequired: "Укажите название",
      priceRequired: "Укажите цену",
      categoryRequired: "Выберите категорию",
      imageRequired: "Добавьте минимум 1 фото",
      imageSquare: "Фото товара должно быть квадратным (1:1)",
    },
    toasts: {
      published: "Товар опубликован",
      drafted: "Сохранено в черновик",
      saveFailed: "Не удалось сохранить товар",
    },
  },
  uz: {
    title: "Mahsulot yaratish",
    basic: {
      title: "Asosiy ma’lumot",
      name: "Nomi",
      sku: "Artikul (ixtiyoriy)",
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
      cancel: "Bekor qilish",
      saveDraft: "Qoralamaga saqlash",
      publish: "Nashr qilish",
    },
    validation: {
      nameRequired: "Nomini kiriting",
      priceRequired: "Narxni kiriting",
      categoryRequired: "Kategoriyani tanlang",
      imageRequired: "Kamida 1 ta rasm qo‘shing",
      imageSquare: "Mahsulot rasmi kvadrat (1:1) bo‘lishi kerak",
    },
    toasts: {
      published: "Mahsulot nashr qilindi",
      drafted: "Qoralamaga saqlandi",
      saveFailed: "Mahsulotni saqlab bo‘lmadi",
    },
  },
};

export function getProductCreateCopy(locale: Locale): ProductCreateCopy {
  return productCreateCopy[locale];
}
