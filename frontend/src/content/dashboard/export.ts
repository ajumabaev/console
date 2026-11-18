import type { Locale } from "@/types/landing";

export type ExportFormat = "csv" | "xlsx" | "json";

export type ExportModalCopy = {
  title: string;
  formatLabel: string;
  formats: Record<ExportFormat, string>;
  cancel: string;
  download: string;
  empty: string;
};

export const EXPORT_FORMAT_ORDER: ExportFormat[] = ["csv", "xlsx", "json"];

const exportModalCopy: Record<Locale, ExportModalCopy> = {
  en: {
    title: "Export data",
    formatLabel: "Choose a file format",
    formats: {
      csv: "CSV (.csv)",
      xlsx: "Excel (.xls)",
      json: "JSON (.json)",
    },
    cancel: "Cancel",
    download: "Download",
    empty: "Nothing to export yet",
  },
  ru: {
    title: "Экспорт данных",
    formatLabel: "Выберите формат файла",
    formats: {
      csv: "CSV (.csv)",
      xlsx: "Excel (.xls)",
      json: "JSON (.json)",
    },
    cancel: "Отмена",
    download: "Скачать",
    empty: "Пока нечего экспортировать",
  },
  uz: {
    title: "Ma’lumotni eksport qilish",
    formatLabel: "Fayl formatini tanlang",
    formats: {
      csv: "CSV (.csv)",
      xlsx: "Excel (.xls)",
      json: "JSON (.json)",
    },
    cancel: "Bekor qilish",
    download: "Yuklab olish",
    empty: "Hali eksport qiladigan ma’lumot yo‘q",
  },
};

export function getExportModalCopy(locale: Locale): ExportModalCopy {
  return exportModalCopy[locale];
}
