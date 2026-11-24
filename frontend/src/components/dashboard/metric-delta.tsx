import { cn } from "@/lib/cn";
import {
  deltaToneClass,
  formatDeltaPercent,
  parsePercentNumber,
} from "@/lib/format";

type MetricDeltaProps = {
  value: string | number | null | undefined;
  className?: string;
  /** Inline next to a value (no block margin). */
  inline?: boolean;
  /** Overview KPIs: hide negative day-over-day deltas. */
  hideNegative?: boolean;
  /** Period share chip (e.g. 12% of 7d total) — no +/- growth styling. */
  variant?: "delta" | "share";
};

/** + green, − red. Zero delta is hidden (not shown as `0%`). */
export function MetricDelta({
  value,
  className,
  inline = false,
  hideNegative = false,
  variant = "delta",
}: MetricDeltaProps) {
  const n = parsePercentNumber(value);
  if (n == null || n === 0) return null;

  if (variant === "share") {
    const label = String(value ?? "").trim() || "0%";
    if (label === "0%") return null;
    if (inline) {
      return (
        <span
          className={cn(
            "font-semibold tabular-nums text-muted",
            className,
          )}
        >
          {label}
        </span>
      );
    }
    return (
      <p
        className={cn(
          "mt-1 text-xs font-semibold tabular-nums text-muted",
          className,
        )}
      >
        {label}
      </p>
    );
  }

  if (hideNegative && n < 0) return null;

  const delta = formatDeltaPercent(value);
  if (!delta) return null;

  const tone = deltaToneClass(delta);

  if (inline) {
    return (
      <span className={cn("font-semibold tabular-nums", tone, className)}>
        {delta}
      </span>
    );
  }

  return (
    <p className={cn("mt-1 text-xs font-semibold tabular-nums", tone, className)}>
      {delta}
    </p>
  );
}
