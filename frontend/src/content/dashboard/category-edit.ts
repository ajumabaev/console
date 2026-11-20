import type { Locale } from "@/types/landing";

export type CategoryEditCopy = {
  title: string;
  titleWithId: string;
  basic: {
    title: string;
    name: string;
    description: string;
    descriptionMax: number;
  };
  settings: {
    title: string;
    parent: string;
    parentNone: string;
    sortOrder: string;
    isActive: string;
    showInMenu: string;
    showInCatalog: string;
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
    title: "Category",
    titleWithId: "Category №{id}",
    basic: {
      title: "Basic information",
      name: "Name",
      description: "Description (optional)",
      descriptionMax: 280,
    },
    settings: {
      title: "Settings",
      parent: "Parent category",
      parentNone: "No parent",
      sortOrder: "Display order",
      isActive: "Category is active",
      showInMenu: "Show in category menu",
      showInCatalog: "Show in catalog",
    },
    actions: {
      save: "Save",
      delete: "Delete",
      cancel: "Cancel",
      confirm: "Confirm",
    },
    confirm: {
      delete: {
        title: "Delete this category?",
        description: "This action cannot be undone.",
      },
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
    title: "Категория",
    titleWithId: "Категория №{id}",
    basic: {
      title: "Основная информация",
      name: "Название",
      description: "Описание (необязательно)",
      descriptionMax: 280,
    },
    settings: {
      title: "Настройки",
      parent: "Родительская категория",
      parentNone: "Без родителя",
      sortOrder: "Порядок отображения",
      isActive: "Категория активна",
      showInMenu: "Показывать в меню категорий",
      showInCatalog: "Показывать в каталоге",
    },
    actions: {
      save: "Сохранить",
      delete: "Удалить",
      cancel: "Отмена",
      confirm: "Подтвердить",
    },
    confirm: {
      delete: {
        title: "Удалить эту категорию?",
        description: "Это действие нельзя отменить.",
      },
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
    title: "Kategoriya",
    titleWithId: "Kategoriya №{id}",
    basic: {
      title: "Asosiy ma’lumot",
      name: "Nomi",
      description: "Tavsif (ixtiyoriy)",
      descriptionMax: 280,
    },
    settings: {
      title: "Sozlamalar",
      parent: "Ota kategoriya",
      parentNone: "Otasiz",
      sortOrder: "Ko‘rsatish tartibi",
      isActive: "Kategoriya faol",
      showInMenu: "Kategoriya menyusida ko‘rsatish",
      showInCatalog: "Katalogda ko‘rsatish",
    },
    actions: {
      save: "Saqlash",
      delete: "O‘chirish",
      cancel: "Bekor qilish",
      confirm: "Tasdiqlash",
    },
    confirm: {
      delete: {
        title: "Bu kategoriyani o‘chirasizmi?",
        description: "Bu amalni qaytarib bo‘lmaydi.",
      },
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
