import Link from "next/link";

import Icon from "@/components/Icon";
import FavoritePropertyButton from "@/features/favorites/components/FavoritePropertyButton";
import { formatArea, formatCurrencyTND } from "@/lib/format";
import { getPropertyCoverImage } from "@/lib/media";
import type { Property } from "@/lib/models";
import { gouvernorateLabel, propertyTypeLabel, transactionTypeLabel } from "@/lib/labels";
import ImgWithFallback from "@/components/ImgWithFallback";

// Renders the property card component.
export default function PropertyCard({
  property,
  isFavorite = false,
  refreshOnUnfavorite = false,
}: {
  property: Property;
  isFavorite?: boolean;
  refreshOnUnfavorite?: boolean;
}) {
  const cover = getPropertyCoverImage(property);
  const gov = property.gouvernorats ? gouvernorateLabel[property.gouvernorats] : null;

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-border/80 bg-surface shadow-[0_12px_30px_rgba(43,42,40,0.08)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_36px_rgba(43,42,40,0.12)]">
      <Link
        href={`/properties/${property.id}`}
        aria-label={`View details for ${property.title}`}
        className="absolute inset-0 z-10 rounded-[1.75rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
      />

      <div className="relative aspect-[16/11] overflow-hidden bg-surface-2">
        <ImgWithFallback
          alt={property.title}
          src={cover}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
          loading="lazy"
          width={900}
          height={620}
          sizes="(max-width: 640px) 94vw, (max-width: 1024px) 48vw, (max-width: 1536px) 32vw, 380px"
          quality={44}
          referrerPolicy="no-referrer"
        />
        <div className="absolute right-3 top-3 z-20">
          <FavoritePropertyButton
            propertyId={property.id}
            initialIsFavorite={isFavorite}
            refreshOnUnfavorite={refreshOnUnfavorite}
            className="inline-flex size-9 items-center justify-center rounded-full border border-border/80 bg-surface/95 text-sm text-foreground shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:bg-surface disabled:cursor-not-allowed disabled:opacity-70"
          />
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/35 to-transparent" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-2 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1 rounded-full bg-surface/92 px-2.5 py-1 text-brand shadow-sm">
            <Icon name="tag" className="size-3" />
            {transactionTypeLabel[property.transaction_type]}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-surface/92 px-2.5 py-1 text-foreground shadow-sm">
            <Icon name="building" className="size-3" />
            {propertyTypeLabel[property.type]}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col space-y-4 p-5">
        <div className="space-y-2">
          {gov ? (
            <div className="inline-flex items-center gap-1 rounded-full bg-brand-2/10 px-2.5 py-1 text-xs font-semibold text-brand-2">
              <Icon name="location" className="size-3" />
              {gov}
            </div>
          ) : (
            <div className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-muted">
              <Icon name="location" className="size-3" />
              Location pending
            </div>
          )}

          <div className="line-clamp-2 font-heading text-2xl leading-snug text-foreground">{property.title}</div>
          <div className="line-clamp-1 text-sm text-muted/90">{property.address || "Address not provided"}</div>
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-border/70 pt-4">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted">Price</div>
            <div className="text-xl font-semibold text-foreground">{formatCurrencyTND(property.price)}</div>
          </div>
          <div className="text-right text-sm">
            <div className="text-xs uppercase tracking-wide text-muted">Area</div>
            <div className="font-semibold text-foreground">{formatArea(property.surface)}</div>
            <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-brand transition-colors group-hover:text-brand-2">
              View details <Icon name="arrow-right" className="size-3" />
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
