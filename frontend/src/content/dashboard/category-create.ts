import type { Locale } from "@/types/landing";

export type CategoryCreateCopy = {
  title: string;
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
    cancel: string;
    saveDraft: string;
    create: string;
  };
  validation: {
    nameRequired: string;
  };
  toasts: {
    created: string;
    drafted: string;
    saveFailed: string;
    nameTaken: string;
  };
};

export const categoryCreateCopy: Record<Locale, CategoryCreateCopy> = {
  en: {
    title: "Create category",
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
      cancel: "Cancel",
      saveDraft: "Save as draft",
      create: "Create",
    },
    validation: {
      nameRequired: "Enter a category name",
    },
    toasts: {
      created: "Category created",
      drafted: "Saved as draft",
      saveFailed: "Could not save category",
      nameTaken: "A category with this name already exists",
    },
  },
  ru: {
    title: "Создать категорию",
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
      cancel: "Отмена",
      saveDraft: "Сохранить в черновик",
      create: "Создать",
    },
    validation: {
      nameRequired: "Укажите название категории",
    },
    toasts: {
      created: "Категория создана",
      drafted: "Сохранено в черновик",
      saveFailed: "Не удалось сохранить категорию",
      nameTaken: "Категория с таким названием уже есть",
    },
  },
  uz: {
    title: "Kategoriya yaratish",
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
      cancel: "Bekor qilish",
      saveDraft: "Qoralamaga saqlash",
      create: "Yaratish",
    },
    validation: {
      nameRequired: "Kategoriya nomini kiriting",
    },
    toasts: {
      created: "Kategoriya yaratildi",
      drafted: "Qoralamaga saqlandi",
      saveFailed: "Kategoriyani saqlab bo‘lmadi",
      nameTaken: "Bunday nomli kategoriya allaqachon bor",
    },
  },
};

export function getCategoryCreateCopy(locale: Locale): CategoryCreateCopy {
  return categoryCreateCopy[locale];
}
