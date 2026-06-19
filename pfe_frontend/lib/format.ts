// Formats currency tnd.
export function formatCurrencyTND(value: string | number | null | undefined) {
  if (value === null || value === undefined) return "N/A";
  const n = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(n)) return String(value);
  return new Intl.NumberFormat("en-TN", {
    style: "currency",
    currency: "TND",
    maximumFractionDigits: 0,
  }).format(n);
}

// Formats area.
export function formatArea(value: string | number | null | undefined) {
  if (value === null || value === undefined) return "N/A";
  const n = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(n)) return `${value} m²`;
  return `${new Intl.NumberFormat("en-TN", { maximumFractionDigits: 0 }).format(n)} m²`;
}

// Formats date time.
export function formatDateTime(value: string) {
  const d = new Date(value);
  return new Intl.DateTimeFormat("en-TN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}

// Builds query.
export function buildQuery(params: Record<string, string | number | null | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === null || v === undefined) continue;
    const s = String(v).trim();
    if (!s) continue;
    qs.set(k, s);
  }
  const str = qs.toString();
  return str ? `?${str}` : "";
}
