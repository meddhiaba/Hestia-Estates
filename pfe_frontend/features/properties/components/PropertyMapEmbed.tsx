import { googleMapsEmbedUrl, googleMapsSearchUrl, propertyMapQuery } from "@/lib/maps";
import type { Property } from "@/lib/models";

// Renders the property map embed component.
export default function PropertyMapEmbed({
  property,
  height = 280,
}: {
  property: Pick<Property, "title" | "address" | "location_coords">;
  height?: number;
}) {
  const query = propertyMapQuery(property);
  if (!query) {
    return (
      <div className="rounded-3xl border border-border bg-surface p-6">
        <div className="font-heading text-2xl text-foreground">Location</div>
        <div className="mt-2 text-sm text-muted">No address or coordinates provided for this listing.</div>
      </div>
    );
  }

  const embed = googleMapsEmbedUrl(query);
  const href = googleMapsSearchUrl(query);

  return (
    <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
      <div className="flex items-center justify-between gap-3 p-6 pb-3">
        <div className="font-heading text-2xl text-foreground">Location</div>
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-sm font-semibold text-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-surface-2 hover:shadow-md active:translate-y-0"
        >
          <i className="fa-solid fa-map-location-dot text-brand-2" aria-hidden="true" />
          Open map
        </a>
      </div>
      <div className="px-6 pb-6">
        <div className="overflow-hidden rounded-2xl border border-border bg-surface-2">
          <iframe
            title={`Map: ${property.title}`}
            src={embed}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="w-full"
            style={{ height }}
          />
        </div>
      </div>
    </div>
  );
}

