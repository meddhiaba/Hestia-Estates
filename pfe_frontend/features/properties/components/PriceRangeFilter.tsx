"use client";

import { useMemo, useState, type CSSProperties } from "react";

// Handles clamp.
function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

// Formats tnd.
function formatTnd(n: number) {
  return new Intl.NumberFormat("en-TN", { maximumFractionDigits: 0 }).format(n);
}

// Renders the price range filter component.
export default function PriceRangeFilter({
  minLimit,
  maxLimit,
  step,
  initialMin,
  initialMax,
}: {
  minLimit: number;
  maxLimit: number;
  step: number;
  initialMin: number | null;
  initialMax: number | null;
}) {
  const safeMaxLimit = maxLimit <= minLimit ? minLimit + Math.max(step, 1) : maxLimit;
  const [minValue, setMinValue] = useState(() => clamp(initialMin ?? minLimit, minLimit, safeMaxLimit));
  const [maxValue, setMaxValue] = useState(() => clamp(initialMax ?? safeMaxLimit, minLimit, safeMaxLimit));

  const safeMinValue = Math.min(minValue, maxValue);
  const safeMaxValue = Math.max(minValue, maxValue);
  const denominator = Math.max(1, safeMaxLimit - minLimit);

  const minPercent = useMemo(() => ((safeMinValue - minLimit) / denominator) * 100, [safeMinValue, minLimit, denominator]);
  const maxPercent = useMemo(() => ((safeMaxValue - minLimit) / denominator) * 100, [safeMaxValue, minLimit, denominator]);

  const minPriceParam = safeMinValue <= minLimit ? "" : String(safeMinValue);
  const maxPriceParam = safeMaxValue >= safeMaxLimit ? "" : String(safeMaxValue);

  return (
    <div className="range-slider rounded-2xl border border-border bg-surface-2 p-4 text-sm text-muted">
      <div className="flex items-center justify-between gap-3">
        <div className="font-semibold text-foreground">Price range (TND)</div>
        <div className="text-xs text-muted">
          {formatTnd(safeMinValue)} - {formatTnd(safeMaxValue)}
        </div>
      </div>

      <input type="hidden" name="min_price" value={minPriceParam} />
      <input type="hidden" name="max_price" value={maxPriceParam} />

      <div className="relative mt-4 h-10">
        <div className="absolute left-0 right-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-foreground/10" />
        <div
          className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-brand/70"
          style={{ left: `${minPercent}%`, right: `${100 - maxPercent}%` }}
          aria-hidden="true"
        />

        <input
          aria-label="Minimum price"
          type="range"
          min={minLimit}
          max={safeMaxLimit}
          step={step}
          value={safeMinValue}
          onChange={(e) => {
            const next = Number(e.target.value);
            setMinValue(clamp(Math.min(next, safeMaxValue), minLimit, safeMaxLimit));
          }}
          className="range-input range-input-min absolute left-0 right-0 top-1/2 h-2 -translate-y-1/2 appearance-none bg-transparent"
          style={{ accentColor: "var(--brand)" } as CSSProperties}
        />
        <input
          aria-label="Maximum price"
          type="range"
          min={minLimit}
          max={safeMaxLimit}
          step={step}
          value={safeMaxValue}
          onChange={(e) => {
            const next = Number(e.target.value);
            setMaxValue(clamp(Math.max(next, safeMinValue), minLimit, safeMaxLimit));
          }}
          className="range-input range-input-max absolute left-0 right-0 top-1/2 h-2 -translate-y-1/2 appearance-none bg-transparent"
          style={{ accentColor: "var(--brand)" } as CSSProperties}
        />
      </div>

      <div className="mt-2 flex items-center justify-between text-xs">
        <span className="font-mono text-foreground">{formatTnd(minLimit)}</span>
        <span className="font-mono text-foreground">{formatTnd(safeMaxLimit)}</span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="grid gap-1">
          <span className="text-xs text-muted">Min (manual)</span>
          <input
            type="number"
            min={minLimit}
            max={safeMaxValue}
            step={step}
            value={safeMinValue}
            onChange={(e) => {
              const next = Number(e.target.value);
              if (!Number.isFinite(next)) return;
              setMinValue(clamp(Math.min(next, safeMaxValue), minLimit, safeMaxLimit));
            }}
            className="h-10 rounded-xl border border-border bg-surface px-3 text-sm text-foreground shadow-sm outline-none transition focus:border-brand/40"
          />
        </label>
        <label className="grid gap-1">
          <span className="text-xs text-muted">Max (manual)</span>
          <input
            type="number"
            min={safeMinValue}
            max={safeMaxLimit}
            step={step}
            value={safeMaxValue}
            onChange={(e) => {
              const next = Number(e.target.value);
              if (!Number.isFinite(next)) return;
              setMaxValue(clamp(Math.max(next, safeMinValue), minLimit, safeMaxLimit));
            }}
            className="h-10 rounded-xl border border-border bg-surface px-3 text-sm text-foreground shadow-sm outline-none transition focus:border-brand/40"
          />
        </label>
      </div>
    </div>
  );
}
