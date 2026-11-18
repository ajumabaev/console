import type { Locale } from "@/types/landing";

export type CategoryEditCopy = {
  title: string;
  basic: {
    title: string;
    name: string;
    description: string;
    descriptionMax: number;
  };
  actions: {
    save: string;
    delete: string;
    cancel: string;
    confirm: string;
  };
  confirm: {
    delete: string;
  };
  validation: {
    nameRequired: string;
  };
  toasts: {
    saved: string;
    deleted: string;
    saveFailed: string;
    deleteFailed: string;
    nameTaken: string;
    notEmpty: string;
  };
  loadFailed: string;
  notFound: string;
  retry: string;
};

export const categoryEditCopy: Record<Locale, CategoryEditCopy> = {
  en: {
    title: "Edit category",
    basic: {
      title: "Basic information",
      name: "Name",
      description: "Description (optional)",
      descriptionMax: 280,
    },
    actions: {
      save: "Save",
      delete: "Delete",
      cancel: "Cancel",
      confirm: "Confirm",
    },
    confirm: {
      delete: "Delete this category? This cannot be undone.",
    },
    validation: {
      nameRequired: "Enter a category name",
    },
    toasts: {
      saved: "Category saved",
      deleted: "Category deleted",
      saveFailed: "Could not save category",
      deleteFailed: "Could not delete category",
      nameTaken: "A category with this name already exists",
      notEmpty: "Remove products from this category before deleting",
    },
    loadFailed: "Could not load category",
    notFound: "Category not found",
    retry: "Retry",
  },
  ru: {
    title: "Редактировать категорию",
    basic: {
      title: "Основная информация",
      name: "Название",
      description: "Описание (необязательно)",
      descriptionMax: 280,
    },
    actions: {
      save: "Сохранить",
      delete: "Удалить",
      cancel: "Отмена",
      confirm: "Подтвердить",
    },
    confirm: {
      delete: "Удалить эту категорию? Это действие нельзя отменить.",
    },
    validation: {
      nameRequired: "Укажите название категории",
    },
    toasts: {
      saved: "Категория сохранена",
      deleted: "Категория удалена",
      saveFailed: "Не удалось сохранить категорию",
      deleteFailed: "Не удалось удалить категорию",
      nameTaken: "Категория с таким названием уже существует",
      notEmpty: "Сначала удалите товары из этой категории",
    },
    loadFailed: "Не удалось загрузить категорию",
    notFound: "Категория не найдена",
    retry: "Повторить",
  },
  uz: {
    title: "Kategoriyani tahrirlash",
    basic: {
      title: "Asosiy ma’lumot",
      name: "Nomi",
      description: "Tavsif (ixtiyoriy)",
      descriptionMax: 280,
    },
    actions: {
      save: "Saqlash",
      delete: "O‘chirish",
      cancel: "Bekor qilish",
      confirm: "Tasdiqlash",
    },
    confirm: {
      delete: "Bu kategoriyani o‘chirasizmi? Bu amalni qaytarib bo‘lmaydi.",
    },
    validation: {
      nameRequired: "Kategoriya nomini kiriting",
    },
    toasts: {
      saved: "Kategoriya saqlandi",
      deleted: "Kategoriya o‘chirildi",
      saveFailed: "Kategoriyani saqlab bo‘lmadi",
      deleteFailed: "Kategoriyani o‘chirib bo‘lmadi",
      nameTaken: "Bunday nomli kategoriya allaqachon mavjud",
      notEmpty: "O‘chirishdan oldin mahsulotlarni kategoriyadan olib tashlang",
    },
    loadFailed: "Kategoriyani yuklab bo‘lmadi",
    notFound: "Kategoriya topilmadi",
    retry: "Qayta urinish",
  },
};

export function getCategoryEditCopy(locale: Locale): CategoryEditCopy {
  return categoryEditCopy[locale];
}
