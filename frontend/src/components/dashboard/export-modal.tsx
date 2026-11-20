"use client";

import { X } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  EXPORT_FORMAT_ORDER,
  getExportModalCopy,
  type ExportFormat,
} from "@/content/dashboard/export";
import { cn } from "@/lib/cn";
import { useDashboardLayer } from "@/lib/dashboard-layer";
import {
  downloadExportFile,
  type ExportColumn,
  type ExportRow,
} from "@/lib/export-download";
import type { Locale } from "@/types/landing";

type ExportModalProps = {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  filename: string;
  columns: ExportColumn[];
  rows: ExportRow[];
};

export function ExportModal({
  open,
  onClose,
  locale,
  filename,
  columns,
  rows,
}: ExportModalProps) {
  const copy = useMemo(() => getExportModalCopy(locale), [locale]);
  const titleId = useId();
  const [format, setFormat] = useState<ExportFormat>("csv");

  useDashboardLayer(open, onClose);

  useEffect(() => {
    if (!open) return;
    setFormat("csv");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const onDownload = () => {
    downloadExportFile({ filename, format, columns, rows });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        aria-label={copy.cancel}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 w-full max-w-md rounded-t-2xl bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink shadow-[0_16px_48px_rgb(0_0_0/0.14)] dark:shadow-[0_16px_48px_rgb(0_0_0/0.45)] sm:rounded-2xl sm:pb-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-lg font-semibold tracking-tight">
              {copy.title}
            </h2>
          </div>
          <button
            type="button"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
            aria-label={copy.cancel}
            onClick={onClose}
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        <fieldset className="mt-5">
          <legend className="text-sm font-medium text-muted">{copy.formatLabel}</legend>
          <div className="mt-2 space-y-1.5">
            {EXPORT_FORMAT_ORDER.map((value) => {
              const selected = format === value;
              return (
                <label
                  key={value}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-3 text-sm transition-colors",
                    selected
                      ? "bg-inset font-medium text-ink"
                      : "text-muted hover:bg-inset/70 hover:text-ink",
                  )}
                >
                  <input
                    type="radio"
                    name="export-format"
                    value={value}
                    checked={selected}
                    onChange={() => setFormat(value)}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>{copy.formats[value]}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" className="rounded-full" onClick={onClose}>
            {copy.cancel}
          </Button>
          <Button
            type="button"
            variant="accent"
            className="rounded-full"
            onClick={onDownload}
            disabled={rows.length === 0}
          >
            {copy.download}
          </Button>
        </div>
      </div>
    </div>
  );
}
