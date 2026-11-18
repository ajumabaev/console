"use client";

import { useId, useMemo } from "react";

import { cn } from "@/lib/cn";

type TrendChartProps = {
  labels: string[];
  values: number[];
  ariaLabel: string;
  className?: string;
};

function niceTicks(min: number, max: number, count = 7): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    return Array.from({ length: count }, (_, i) => i * 20 + 80);
  }
  const span = max - min;
  const rawStep = span / Math.max(count - 1, 1);
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(rawStep, 1)));
  const residual = rawStep / magnitude;
  const step =
    residual <= 1 ? magnitude : residual <= 2 ? 2 * magnitude : residual <= 5 ? 5 * magnitude : 10 * magnitude;
  const niceMin = Math.floor(min / step) * step;
  const niceMax = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let value = niceMin; value <= niceMax + step / 2; value += step) {
    ticks.push(Math.round(value));
  }
  if (ticks.length < 2) return [niceMin, niceMax];
  return ticks;
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M${points[0].x} ${points[0].y}`;

  let d = `M${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

export function TrendChart({ labels, values, ariaLabel, className }: TrendChartProps) {
  const reactId = useId();
  const fillId = `trend-fill-${reactId.replace(/:/g, "")}`;

  const series = useMemo(() => {
    const safeValues =
      values.length > 0
        ? values
        : labels.map((_, index) => 100 + index * 8 + (index % 2 === 0 ? 12 : -6));
    const count = Math.max(labels.length, safeValues.length, 2);
    return Array.from({ length: count }, (_, index) => {
      return safeValues[Math.min(index, safeValues.length - 1)] ?? 0;
    });
  }, [labels.length, values]);

  const chart = useMemo(() => {
    const width = 640;
    const height = 220;
    const padR = 8;
    const padT = 10;
    const padB = 6;
    const padL = 0;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;
    const dataMin = Math.min(...series);
    const dataMax = Math.max(...series);
    const pad = Math.max((dataMax - dataMin) * 0.14, 10);
    const ticks = niceTicks(dataMin - pad, dataMax + pad, 7);
    const yMin = ticks[0] ?? dataMin;
    const yMax = ticks[ticks.length - 1] ?? dataMax;
    const yRange = Math.max(yMax - yMin, 1);

    const points = series.map((value, index) => {
      const x =
        series.length === 1 ? padL + plotW / 2 : padL + (index / (series.length - 1)) * plotW;
      const y = padT + ((yMax - value) / yRange) * plotH;
      return { x, y, value };
    });

    const linePath = buildSmoothPath(points);
    const last = points[points.length - 1];
    const areaPath = last
      ? `${linePath} L${last.x} ${padT + plotH} L${points[0].x} ${padT + plotH} Z`
      : "";

    const lastLeft = last ? (last.x / width) * 100 : 0;
    const lastTop = last ? (last.y / height) * 100 : 0;

    return {
      width,
      height,
      padT,
      padR,
      padL,
      plotH,
      ticks,
      yMin,
      yMax,
      yRange,
      points,
      linePath,
      areaPath,
      last,
      lastLeft,
      lastTop,
    };
  }, [series]);

  return (
    <div className={cn("flex w-full flex-col", className)}>
      <div className="flex min-h-0 flex-1 gap-2">
        <div className="relative w-8 shrink-0 self-stretch sm:w-9" aria-hidden>
          {chart.ticks.map((tick) => {
            const top =
              (chart.padT / chart.height) * 100 +
              ((chart.yMax - tick) / chart.yRange) * ((chart.plotH / chart.height) * 100);
            return (
              <span
                key={tick}
                className="absolute right-0 -translate-y-1/2 text-[10px] tabular-nums text-muted sm:text-[11px]"
                style={{ top: `${top}%` }}
              >
                {tick}
              </span>
            );
          })}
        </div>

        <div className="relative min-w-0 flex-1">
          <svg
            viewBox={`0 0 ${chart.width} ${chart.height}`}
            className="h-full w-full"
            role="img"
            aria-label={ariaLabel}
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.34" />
                <stop offset="55%" stopColor="var(--accent)" stopOpacity="0.1" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
              </linearGradient>
            </defs>

            {chart.ticks.map((tick) => {
              const y = chart.padT + ((chart.yMax - tick) / chart.yRange) * chart.plotH;
              return (
                <line
                  key={`grid-${tick}`}
                  x1={chart.padL}
                  y1={y}
                  x2={chart.width - chart.padR}
                  y2={y}
                  stroke="var(--border)"
                  strokeOpacity="0.75"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}

            <path d={chart.areaPath} fill={`url(#${fillId})`} />
            <path
              d={chart.linePath}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {chart.last ? (
            <span
              className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_28%,transparent)]"
              style={{ left: `${chart.lastLeft}%`, top: `${chart.lastTop}%` }}
              aria-hidden
            />
          ) : null}
        </div>
      </div>

      <div
        className="mt-2 grid gap-1 pl-10 text-center sm:pl-11"
        style={{
          gridTemplateColumns: `repeat(${Math.max(labels.length, 1)}, minmax(0, 1fr))`,
        }}
      >
        {labels.map((label) => (
          <span
            key={label}
            className="truncate text-[10px] font-medium text-muted sm:text-xs"
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Wave-like demo series matching label count / period intensity. */
export function buildDemoTrendValues(count: number, intensity = 1): number[] {
  const n = Math.max(count, 2);
  const base = [102, 118, 112, 128, 122, 141, 134, 158, 149, 172, 168, 188];
  return Array.from({ length: n }, (_, index) => {
    const t = index / (n - 1);
    const sample = base[Math.min(Math.round(t * (base.length - 1)), base.length - 1)] ?? 120;
    const wobble = Math.sin(index * 1.15) * 6 + Math.cos(index * 0.55) * 4;
    return Math.round((sample + wobble) * intensity);
  });
}
