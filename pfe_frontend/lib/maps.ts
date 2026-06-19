import type { Property } from "@/lib/models";

export type LatLng = { lat: number; lng: number };

// Handles is finite number.
function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

// Handles is valid lat lng.
export function isValidLatLng(v: unknown): v is LatLng {
  if (!v || typeof v !== "object") return false;
  const maybe = v as Partial<LatLng>;
  return isFiniteNumber(maybe.lat) && isFiniteNumber(maybe.lng) && maybe.lat >= -90 && maybe.lat <= 90 && maybe.lng >= -180 && maybe.lng <= 180;
}

// Handles property map query.
export function propertyMapQuery(property: Pick<Property, "title" | "address" | "location_coords">): string | null {
  if (isValidLatLng(property.location_coords)) {
    // Use a stable decimal representation; Google accepts "lat,lng" in the query.
    return `${property.location_coords.lat},${property.location_coords.lng}`;
  }

  // Handles address.
  const address = (property.address || "").trim();
  if (address) return address;

  // Handles title.
  const title = (property.title || "").trim();
  if (title) return title;

  return null;
}

// Handles google maps search url.
export function googleMapsSearchUrl(query: string): string {
  const q = encodeURIComponent(query);
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}

// Handles google maps embed url.
export function googleMapsEmbedUrl(query: string, zoom: number = 15): string {
  const q = encodeURIComponent(query);
  const z = Number.isFinite(zoom) ? Math.max(1, Math.min(21, Math.round(zoom))) : 15;
  return `https://www.google.com/maps?q=${q}&z=${z}&output=embed`;
}

