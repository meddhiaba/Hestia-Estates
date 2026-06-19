type ChartDatum = {
  label: string;
  value: number;
  color?: string;
};

// Formats compact number.
function formatCompactNumber(value: number) {
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

// Renders the dashboard stat card component.
export function DashboardStatCard({
  title,
  value,
  hint,
  iconClassName,
}: {
  title: string;
  value: string | number;
  hint?: string;
  iconClassName: string;
}) {
  return (
    <article className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.12em] text-muted">{title}</p>
          <p className="mt-2 text-2xl font-semibold text-foreground">{value}</p>
          {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
        </div>
        <span className="inline-flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
          <i className={iconClassName} aria-hidden="true" />
        </span>
      </div>
    </article>
  );
}

// Renders the dashboard donut chart component.
export function DashboardDonutChart({
  title,
  subtitle,
  data,
}: {
  title: string;
  subtitle?: string;
  data: ChartDatum[];
}) {
  const normalized = data
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value);

  const total = normalized.reduce((sum, item) => sum + item.value, 0);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const segments = total > 0
    ? normalized.reduce<Array<ChartDatum & { segment: number; offset: number }>>((acc, item, index) => {
      // Handles segment.
      const segment = (item.value / total) * circumference;
      const offset = index === 0 ? 0 : acc[index - 1].offset + acc[index - 1].segment;
      acc.push({ ...item, segment, offset });
      return acc;
    }, [])
    : [];

  return (
    <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      {subtitle ? <p className="mt-1 text-sm text-muted">{subtitle}</p> : null}

      {total > 0 ? (
        <div className="mt-4 grid gap-4 md:grid-cols-[160px_1fr] md:items-center">
          <div className="relative mx-auto size-[160px]">
            <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="12"
                className="text-border/60"
              />
              {segments.map((item) => {
                const dashArray = `${item.segment} ${circumference - item.segment}`;
                return (
                  <circle
                    key={item.label}
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    strokeWidth="12"
                    strokeLinecap="butt"
                    strokeDasharray={dashArray}
                    strokeDashoffset={-item.offset}
                    stroke={item.color || "var(--brand)"}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div>
                <div className="text-xs uppercase tracking-[0.1em] text-muted">Total</div>
                <div className="text-xl font-semibold text-foreground">{formatCompactNumber(total)}</div>
              </div>
            </div>
          </div>

          <div className="grid gap-2">
            {normalized.map((item) => {
              const percentage = Math.round((item.value / total) * 100);
              return (
                <div key={item.label} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2/55 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-block size-2.5 rounded-full" style={{ backgroundColor: item.color || "var(--brand)" }} />
                    <span className="text-sm text-foreground">{item.label}</span>
                  </div>
                  <div className="text-sm font-medium text-foreground">
                    {item.value} ({percentage}%)
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-border bg-surface-2/55 px-3 py-6 text-center text-sm text-muted">
          No data available yet.
        </div>
      )}
    </article>
  );
}

// Renders the dashboard line chart component.
export function DashboardLineChart({
  title,
  subtitle,
  data,
}: {
  title: string;
  subtitle?: string;
  data: ChartDatum[];
}) {
  const values = data.map((item) => item.value);
  const maxValue = Math.max(...values, 1);
  const width = 520;
  const height = 220;
  const left = 36;
  const right = 18;
  const top = 16;
  const bottom = 34;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const steps = Math.max(1, data.length - 1);

  const points = data.map((item, index) => {
    const x = left + (index / steps) * chartWidth;
    const y = top + chartHeight - (item.value / maxValue) * chartHeight;
    return { x, y, value: item.value, label: item.label };
  });

  const linePath = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(top + chartHeight).toFixed(1)} L ${points[0].x.toFixed(1)} ${(top + chartHeight).toFixed(1)} Z`
      : "";

  const guideValues = [0.25, 0.5, 0.75, 1].map((ratio) => Math.round(maxValue * ratio));
  const gradientId = `chartAreaGradient-${title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;

  return (
    <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      {subtitle ? <p className="mt-1 text-sm text-muted">{subtitle}</p> : null}

      {data.length > 0 ? (
        <div className="mt-4">
          <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full">
            {guideValues.map((value, index) => {
              const y = top + chartHeight - (value / maxValue) * chartHeight;
              return (
                <g key={`${value}-${index}`}>
                  <line x1={left} y1={y} x2={width - right} y2={y} className="stroke-border/60" strokeWidth={1} />
                  <text x={left - 8} y={y + 4} textAnchor="end" className="fill-muted text-[10px]">
                    {value}
                  </text>
                </g>
              );
            })}

            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.35" />
                <stop offset="100%" stopColor="var(--brand)" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            <path d={areaPath} fill={`url(#${gradientId})`} />
            <path d={linePath} fill="none" stroke="var(--brand)" strokeWidth={3} strokeLinecap="round" />

            {points.map((point) => (
              <g key={point.label}>
                <circle cx={point.x} cy={point.y} r={3.5} fill="var(--brand-2)" />
              </g>
            ))}

            {points
              .filter((_, index) => index === 0 || index === points.length - 1 || index % 3 === 0)
              .map((point) => (
                <text key={`${point.label}-tick`} x={point.x} y={height - 10} textAnchor="middle" className="fill-muted text-[10px]">
                  {point.label}
                </text>
              ))}
          </svg>
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-border bg-surface-2/55 px-3 py-6 text-center text-sm text-muted">
          No trend data available yet.
        </div>
      )}
    </article>
  );
}

// Renders the dashboard ranked bars component.
export function DashboardRankedBars({
  title,
  subtitle,
  data,
}: {
  title: string;
  subtitle?: string;
  data: ChartDatum[];
}) {
  const sorted = data
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const maxValue = Math.max(...sorted.map((item) => item.value), 1);

  return (
    <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      {subtitle ? <p className="mt-1 text-sm text-muted">{subtitle}</p> : null}

      {sorted.length > 0 ? (
        <div className="mt-4 grid gap-3">
          {sorted.map((item) => (
            <div key={item.label} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate text-foreground">{item.label}</span>
                <span className="font-semibold text-foreground">{item.value}</span>
              </div>
              <div className="h-2.5 rounded-full bg-border/50">
                <div
                  className="h-2.5 rounded-full"
                  style={{
                    backgroundColor: item.color || "var(--brand)",
                    width: `${Math.max(8, (item.value / maxValue) * 100)}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-border bg-surface-2/55 px-3 py-6 text-center text-sm text-muted">
          No ranking data available yet.
        </div>
      )}
    </article>
  );
}

export type { ChartDatum };
