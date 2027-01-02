"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/cn";
import {
  formatChartAxisTicks,
  formatUzs,
  localeTag,
  pickChartAxisTickIndices,
} from "@/lib/format";

export type TrendChartValueFormat = "money" | "count";

type TrendChartProps = {
  labels: string[];
  values: number[];
  ariaLabel: string;
  className?: string;
  /** Money → formatUzs; count → locale grouping. Default money. */
  valueFormat?: TrendChartValueFormat;
  locale?: string;
};

const MAX_X_TICKS = 7;
const MAX_Y_TICKS = 6;

function formatTrendValue(
  value: number,
  valueFormat: TrendChartValueFormat,
  locale?: string,
  compact = false,
): string {
  const rounded = Math.round(value);
  if (valueFormat === "money") {
    if (compact && Math.abs(rounded) >= 1000) {
      const tag = locale ? localeTag(locale) : undefined;
      if (Math.abs(rounded) >= 1_000_000) {
        const m = rounded / 1_000_000;
        return `${m.toLocaleString(tag, { maximumFractionDigits: m >= 10 ? 0 : 1 })}M`;
      }
      const k = rounded / 1000;
      return `${k.toLocaleString(tag, { maximumFractionDigits: k >= 10 ? 0 : 1 })}K`;
    }
    return formatUzs(String(rounded));
  }
  const tag = locale ? localeTag(locale) : undefined;
  return rounded.toLocaleString(tag, { maximumFractionDigits: 0 });
}

function niceTicks(min: number, max: number, count = MAX_Y_TICKS): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    return Array.from({ length: Math.min(count, 5) }, (_, i) => i * 20);
  }
  const span = max - min;
  const rawStep = span / Math.max(count - 1, 1);
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(rawStep, 1)));
  const residual = rawStep / magnitude;
  const step =
    residual <= 1
      ? magnitude
      : residual <= 2
        ? 2 * magnitude
        : residual <= 5
          ? 5 * magnitude
          : 10 * magnitude;
  const niceMin = Math.max(0, Math.floor(min / step) * step);
  const niceMax = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let value = niceMin; value <= niceMax + step / 2; value += step) {
    const rounded = Math.round(value);
    if (rounded >= 0) ticks.push(rounded);
  }
  if (ticks.length < 2) return [0, Math.max(niceMax, 1)];
  if (ticks[0] !== 0) ticks.unshift(0);
  // Cap density so left axis never stacks.
  if (ticks.length > count) {
    const out: number[] = [];
    const last = ticks.length - 1;
    for (let t = 0; t < count; t += 1) {
      const i = Math.round((t / (count - 1)) * last);
      const value = ticks[i]!;
      if (out[out.length - 1] !== value) out.push(value);
    }
    return out;
  }
  return ticks;
}

/**
 * Premium SaaS-style curve: Fritsch–Carlson monotone cubic in *value* space,
 * then mapped to SVG Y. No overshoot below 0 / past samples; restrained handles
 * (tension < 1) avoid the wavy “aggressive Bezier” look.
 */
/** Handle length vs classic Hermite (1 = full h/3). <1 = softer, less wavy. */
const CURVE_HANDLE = 0.82;

function buildSmoothPath(
  points: Array<{ x: number; value: number }>,
  valueToY: (value: number) => number,
): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    return `M${points[0].x} ${valueToY(points[0].value)}`;
  }

  const n = points.length;
  const dx: number[] = [];
  const delta: number[] = [];

  for (let i = 0; i < n - 1; i += 1) {
    const xSpan = points[i + 1].x - points[i].x;
    const dValue = points[i + 1].value - points[i].value;
    dx.push(xSpan);
    delta.push(xSpan === 0 ? 0 : dValue / xSpan);
  }

  const m = new Array<number>(n).fill(0);

  // Endpoints: one-sided slopes, lightly damped.
  m[0] = delta[0] ?? 0;
  m[n - 1] = delta[n - 2] ?? 0;

  // Interior: weighted harmonic mean when slopes share a sign (true F–C).
  for (let i = 1; i < n - 1; i += 1) {
    const d0 = delta[i - 1];
    const d1 = delta[i];
    if (d0 === 0 || d1 === 0 || d0 * d1 < 0) {
      m[i] = 0;
      continue;
    }
    const w1 = 2 * dx[i] + dx[i - 1];
    const w2 = dx[i] + 2 * dx[i - 1];
    m[i] = (w1 + w2) / (w1 / d0 + w2 / d1);
  }

  // Fritsch–Carlson α constraint — kill kinks / overshoot on steep jumps.
  for (let i = 0; i < n - 1; i += 1) {
    if (Math.abs(delta[i]) < 1e-12) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / delta[i];
    const b = m[i + 1] / delta[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * delta[i];
      m[i + 1] = t * b * delta[i];
    }
  }

  let d = `M${points[0].x} ${valueToY(points[0].value)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const h = dx[i];
    const y1 = valueToY(p1.value);

    // Flat run → straight segment (no micro-wiggles on a zero plateau).
    if (
      Math.abs(p1.value - p0.value) < 1e-9 &&
      Math.abs(m[i]) < 1e-12 &&
      Math.abs(m[i + 1]) < 1e-12
    ) {
      d += ` L${p1.x} ${y1}`;
      continue;
    }

    const handle = (h / 3) * CURVE_HANDLE;
    const cp1x = p0.x + handle;
    const cp1y = valueToY(p0.value + m[i] * handle);
    const cp2x = p1.x - handle;
    const cp2y = valueToY(p1.value - m[i + 1] * handle);
    d += ` C${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p1.x} ${y1}`;
  }
  return d;
}

export function TrendChart({
  labels,
  values,
  ariaLabel,
  className,
  valueFormat = "money",
  locale,
}: TrendChartProps) {
  const reactId = useId();
  const fillId = `trend-fill-${reactId.replace(/:/g, "")}`;
  const axisRef = useRef<HTMLDivElement>(null);
  const [axisWidth, setAxisWidth] = useState(0);

  useEffect(() => {
    const node = axisRef.current;
    if (!node) return;
    const measure = () => setAxisWidth(node.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const series = useMemo(() => {
    const safeValues =
      values.length > 0
        ? values
        : labels.map((_, index) => 100 + index * 8 + (index % 2 === 0 ? 12 : 6));
    const count = Math.max(labels.length, safeValues.length, 2);
    return Array.from({ length: count }, (_, index) => {
      const raw = safeValues[Math.min(index, safeValues.length - 1)] ?? 0;
      return Math.max(0, Number.isFinite(raw) ? raw : 0);
    });
  }, [labels.length, values]);

  const xTicks = useMemo(() => {
    const sample = formatChartAxisTicks(labels, labels.length ? [0] : [], locale ?? "en")[0]?.label ?? "";
    const labelWidth = Math.max(64, sample.length * 7 + 18);
    const fit = axisWidth > 0 ? Math.max(2, Math.floor(axisWidth / labelWidth)) : MAX_X_TICKS;
    const indices = pickChartAxisTickIndices(labels, Math.min(MAX_X_TICKS, fit));
    return formatChartAxisTicks(labels, indices, locale ?? "en");
  }, [axisWidth, labels, locale]);

  const chart = useMemo(() => {
    const width = 640;
    const height = 220;
    /**
     * Near full-bleed, but inset enough so stroke + endpoint dot/glow
     * stay inside the rounded card (padL/R=0 clipped the last point).
     */
    const padL = 14;
    const padR = 14;
    const padT = 12;
    const padB = 6;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;
    const dataMax = Math.max(...series, 0);
    // All-zero series: keep a readable empty scale (not 0–1).
    // Small real series: light headroom so the line isn't glued to the top.
    const pad =
      dataMax <= 0
        ? valueFormat === "count"
          ? 10
          : 100
        : Math.max(dataMax * 0.15, valueFormat === "count" ? 1 : Math.min(10, dataMax * 0.08));
    const ticks = niceTicks(0, dataMax <= 0 ? pad : dataMax + pad, MAX_Y_TICKS);
    const yMin = 0;
    const yMax = ticks[ticks.length - 1] ?? Math.max(dataMax, 1);
    const yRange = Math.max(yMax - yMin, 1);
    const baselineY = padT + plotH;

    const valueToY = (value: number) => {
      const clamped = Math.max(0, value);
      return padT + ((yMax - clamped) / yRange) * plotH;
    };

    const points = series.map((value, index) => {
      const x =
        series.length === 1
          ? padL + plotW / 2
          : padL + (index / (series.length - 1)) * plotW;
      const y = valueToY(value);
      return { x, y, value };
    });

    const linePath = buildSmoothPath(points, valueToY);
    const last = points[points.length - 1];
    const areaPath = last
      ? `${linePath} L${last.x} ${baselineY} L${points[0].x} ${baselineY} Z`
      : "";

    const lastLeft = last ? (last.x / width) * 100 : 0;
    const lastTop = last ? (last.y / height) * 100 : 0;

    return {
      width,
      height,
      padT,
      padR,
      padL,
      plotW,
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
  }, [series, valueFormat]);

  const formatValue = (value: number, compact = false) =>
    formatTrendValue(value, valueFormat, locale, compact);

  return (
    <div className={cn("flex w-full min-w-0 flex-col", className)}>
      <div className="relative min-h-0 min-w-0 flex-1 overflow-visible">
        <svg
          viewBox={`0 0 ${chart.width} ${chart.height}`}
          className="h-full w-full overflow-visible"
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
            const y =
              chart.padT + ((chart.yMax - tick) / chart.yRange) * chart.plotH;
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

        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {chart.ticks.map((tick) => {
            const top =
              (chart.padT / chart.height) * 100 +
              ((chart.yMax - tick) / chart.yRange) *
                ((chart.plotH / chart.height) * 100);
            return (
              <span
                key={tick}
                className="absolute left-0 -translate-y-1/2 rounded-sm bg-surface/80 px-0.5 text-[10px] tabular-nums text-muted backdrop-blur-[2px] sm:text-[11px]"
                style={{ top: `${top}%` }}
                title={formatValue(tick)}
              >
                {formatValue(tick, true)}
              </span>
            );
          })}
        </div>

        {chart.last ? (
          <span
            className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_28%,transparent)]"
            style={{ left: `${chart.lastLeft}%`, top: `${chart.lastTop}%` }}
            title={formatValue(chart.last.value)}
            aria-hidden
          />
        ) : null}
      </div>

      <div ref={axisRef} className="relative mt-2 h-5 w-full min-w-0 overflow-hidden">
        {xTicks.map((tick) => {
          const left =
            series.length <= 1
              ? 50
              : ((chart.padL +
                  (tick.index / Math.max(series.length - 1, 1)) *
                    chart.plotW) /
                  chart.width) *
                100;
          const isFirst = tick.index === 0;
          const isLast = tick.index === series.length - 1;
          return (
            <span
              key={`${tick.raw}-${tick.index}`}
              className={cn(
                "absolute top-0 whitespace-nowrap text-[10px] font-medium text-muted sm:text-xs",
                isFirst && isLast && "-translate-x-1/2 text-center",
                isFirst && !isLast && "translate-x-0 text-left",
                isLast && !isFirst && "-translate-x-full text-right",
                !isFirst && !isLast && "-translate-x-1/2 text-center",
              )}
              style={{ left: `${left}%` }}
              title={tick.label}
            >
              {tick.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}
