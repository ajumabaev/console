"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { paginationPages } from "@/lib/pagination";
import { cn } from "@/lib/cn";

type TablePaginationProps = {
  page: number;
  pageCount: number;
  total: number;
  showing: string;
  onPageChange: (page: number) => void;
  previousLabel?: string;
  nextLabel?: string;
  /** Inside `bg-surface` boxes use inset so controls stay visible. */
  controlsTone?: "surface" | "inset";
};

export function TablePagination({
  page,
  pageCount,
  total,
  showing,
  onPageChange,
  previousLabel = "Previous page",
  nextLabel = "Next page",
  controlsTone = "surface",
}: TablePaginationProps) {
  if (total === 0) return null;

  const pages = paginationPages(page, pageCount);
  const canPrev = page > 1;
  const canNext = page < pageCount;
  const showControls = pageCount > 1;
  const controlBg = controlsTone === "inset" ? "bg-inset" : "bg-surface";

  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-center",
        showControls ? "sm:justify-between" : "",
      )}
    >
      <p className="text-xs text-muted sm:text-sm">{showing}</p>
      {showControls ? (
        <div className="flex max-w-full shrink-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            disabled={!canPrev}
            onClick={() => onPageChange(page - 1)}
            className={cn(
              "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:text-ink disabled:pointer-events-none disabled:opacity-40",
              controlBg,
            )}
            aria-label={previousLabel}
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          </button>
          {pages.map((token, index) =>
            token === "ellipsis" ? (
              <span key={`gap-${String(pages[index + 1])}`} className="w-6 shrink-0 text-center text-xs text-muted">
                …
              </span>
            ) : (
              <button
                key={token}
                type="button"
                onClick={() => onPageChange(token)}
                aria-current={token === page ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full px-2.5 text-sm tabular-nums",
                  token === page
                    ? "bg-accent font-semibold text-on-accent"
                    : cn(controlBg, "font-medium text-muted hover:text-ink"),
                )}
              >
                {token}
              </button>
            ),
          )}
          <button
            type="button"
            disabled={!canNext}
            onClick={() => onPageChange(page + 1)}
            className={cn(
              "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:text-ink disabled:pointer-events-none disabled:opacity-40",
              controlBg,
            )}
            aria-label={nextLabel}
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
