export const RECENTLY_VIEWED_PROPERTIES_KEY = "hestia_recently_viewed_property_ids";
const MAX_RECENTLY_VIEWED = 12;

// Normalizes ids.
function normalizeIds(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];

  for (const value of input) {
    if (typeof value !== "string") continue;
    const id = value.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }

  return out;
}

// Reads recently viewed property ids.
export function readRecentlyViewedPropertyIds(): string[] {
  if (typeof window === "undefined") return [];

  try {
    const raw = localStorage.getItem(RECENTLY_VIEWED_PROPERTIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return normalizeIds(parsed);
  } catch {
    return [];
  }
}

// Handles remember recently viewed property id.
export function rememberRecentlyViewedPropertyId(propertyId: string) {
  if (typeof window === "undefined") return;

  const id = String(propertyId || "").trim();
  if (!id) return;

  const current = readRecentlyViewedPropertyIds().filter((item) => item !== id);
  const next = [id, ...current].slice(0, MAX_RECENTLY_VIEWED);

  try {
    localStorage.setItem(RECENTLY_VIEWED_PROPERTIES_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota and privacy-mode storage failures.
  }
}
