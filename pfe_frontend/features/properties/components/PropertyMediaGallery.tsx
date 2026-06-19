"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";

import ImgWithFallback from "@/components/ImgWithFallback";
import MediaViewerFallback from "@/components/ui/MediaViewerFallback";
import { resolveMediaUrl } from "@/lib/media";
import type { Property, PropertyMedia, PropertyMediaKind } from "@/lib/models";

const Property360Viewer = dynamic(
  () => import("@/features/properties/components/Property360Viewer"),
  {
    ssr: false,
    loading: () => <MediaViewerFallback label="Loading 360 viewer..." />,
  },
);

const Property3DViewer = dynamic(
  () => import("@/features/properties/components/Property3DViewer"),
  {
    ssr: false,
    loading: () => <MediaViewerFallback label="Loading 3D viewer..." />,
  },
);

function groupBy<T, K extends string | number>(arr: T[], getKey: (item: T) => K): Record<K, T[]> {
  return arr.reduce(
    (acc, item) => {
      const key = getKey(item);
      if (!acc[key]) acc[key] = [];
      acc[key].push(item);
      return acc;
    },
    {} as Record<K, T[]>,
  );
}

// Handles sort media.
function sortMedia(media: PropertyMedia[]) {
  return [...media].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}

// Normalizes text.
function normalizeText(value?: string | null) {
  return (value || "").trim().toLowerCase();
}

// Normalizes room hint.
function normalizeRoomHint(value?: string | null) {
  return normalizeText(value)
    .replace(/\b(panorama|360|3d|model|models|view|views|photo|image)\b/g, " ")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Finds thumbnail photo.
function findThumbnailPhoto(
  item: PropertyMedia,
  photos: PropertyMedia[],
): PropertyMedia | null {
  if (photos.length === 0) return null;

  const targetRoomLabel = normalizeText(item.room_label);
  const targetArea = normalizeText(item.area);
  const targetRoomHint = normalizeRoomHint(item.room_label);
  const livingRoomPhoto = photos.find((photo) => normalizeText(photo.area) === "living_room");
  const firstInteriorPhoto =
    photos.find((photo) => normalizeText(photo.area) !== "exterior") || null;

  if (targetRoomLabel) {
    const byRoomLabel = photos.find((photo) => normalizeText(photo.room_label) === targetRoomLabel);
    if (byRoomLabel) return byRoomLabel;
  }

  if (targetRoomHint) {
    const byRoomHint = photos.find((photo) => {
      const photoRoomHint = normalizeRoomHint(photo.room_label);
      return (
        photoRoomHint === targetRoomHint ||
        photoRoomHint.includes(targetRoomHint) ||
        targetRoomHint.includes(photoRoomHint)
      );
    });
    if (byRoomHint) return byRoomHint;
  }

  if (targetArea) {
    const byArea = photos.find((photo) => normalizeText(photo.area) === targetArea);
    if (byArea) return byArea;
  }

  return livingRoomPhoto || firstInteriorPhoto || photos.find((photo) => photo.is_cover) || photos[0] || null;
}

const kindLabels: Record<PropertyMediaKind, string> = {
  IMAGE_2D: "Photos",
  IMAGE_360: "360 Views",
  FLOOR_PLAN: "Floor Plans",
  IMAGE_3D: "3D Models",
  VIDEO: "Videos",
};

// Renders the property media gallery component.
export default function PropertyMediaGallery({ property }: { property: Property }) {
  const media = useMemo(
    () =>
      Array.isArray(property.media_items)
        ? property.media_items.filter((m) => m && (m.url || m.storage_key))
        : [],
    [property.media_items],
  );

  const mediaByKind = useMemo(() => groupBy(media, (m) => m.kind), [media]);
  const kinds = Object.keys(mediaByKind) as PropertyMediaKind[];

  const [activeKind, setActiveKind] = useState<PropertyMediaKind>(kinds[0] || "IMAGE_2D");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const effectiveKind = mediaByKind[activeKind] ? activeKind : kinds[0] || "IMAGE_2D";

  const activeMedia = useMemo(
    () => sortMedia(mediaByKind[effectiveKind] || []),
    [mediaByKind, effectiveKind],
  );

  const groupedByArea = useMemo(
    () => groupBy(activeMedia, (m) => m.room_label || m.area || "General"),
    [activeMedia],
  );
  const photoMedia = useMemo(
    () => sortMedia(mediaByKind.IMAGE_2D || []),
    [mediaByKind],
  );

  const selectedMedia = useMemo(
    () => activeMedia.find((item) => item.id === selectedId) || null,
    [activeMedia, selectedId],
  );
  const cover = useMemo(
    () => selectedMedia || activeMedia.find((item) => item.is_cover) || activeMedia[0] || null,
    [activeMedia, selectedMedia],
  );
  const coverSrc = useMemo(
    () => (cover && resolveMediaUrl(cover)) || "/images/property-placeholder.svg",
    [cover],
  );

  // Handles render main preview.
  const renderMainPreview = () => {
    if (!cover) {
      return (
        <ImgWithFallback
          src="/images/property-placeholder.svg"
          alt={property.title}
          className="h-full w-full object-cover"
          sizes="(max-width: 768px) 100vw, 75vw"
          quality={52}
        />
      );
    }

    if (cover.kind === "IMAGE_360") {
      return (
        <Property360Viewer
          src={coverSrc}
          alt={cover.room_label || property.title}
          className="h-full w-full"
        />
      );
    }

    if (cover.kind === "IMAGE_3D") {
      return (
        <Property3DViewer
          src={coverSrc}
          alt={cover.room_label || property.title}
          className="h-full w-full"
        />
      );
    }

    if (cover.kind === "VIDEO") {
      return (
        <video
          src={coverSrc}
          className="h-full w-full object-cover"
          controls
          playsInline
          preload="metadata"
        />
      );
    }

    return (
      <ImgWithFallback
        src={coverSrc}
        alt={property.title}
        className="h-full w-full object-cover"
        sizes="(max-width: 768px) 100vw, 75vw"
        quality={52}
      />
    );
  };

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
        <div className="aspect-[16/9] bg-surface-2">
          {renderMainPreview()}
        </div>
      </div>

      {kinds.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {kinds.map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => {
                setActiveKind(kind);
                setSelectedId(null);
              }}
              className={`rounded-xl border px-3 py-1.5 text-sm font-medium transition ${
                effectiveKind === kind
                  ? "border-brand bg-brand text-white"
                  : "border-border bg-surface text-foreground hover:bg-surface-2"
              }`}
            >
              {kindLabels[kind] || kind}
            </button>
          ))}
        </div>
      ) : null}

      <div className="space-y-5">
        {Object.entries(groupedByArea).map(([area, items]) => (
          <div key={area} className="space-y-2">
            <div className="text-sm font-semibold text-muted">{area}</div>

            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {items.map((item) => {
                const defaultSrc = resolveMediaUrl(item) || "/images/property-placeholder.svg";
                const thumbnailPhoto =
                  item.kind === "IMAGE_360" || item.kind === "IMAGE_3D"
                    ? findThumbnailPhoto(item, photoMedia)
                    : null;
                const thumbnailSrc =
                  (thumbnailPhoto && resolveMediaUrl(thumbnailPhoto)) || defaultSrc;
                const isActive = cover?.id === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`relative overflow-hidden rounded-xl border transition ${
                      isActive
                        ? "border-brand shadow-[0_0_0_2px_rgba(85,107,87,0.2)]"
                        : "border-border hover:border-brand/40"
                    }`}
                  >
                    {item.kind === "VIDEO" ? (
                      <video
                        src={defaultSrc}
                        className="aspect-square w-full object-cover"
                        muted
                        playsInline
                        preload="metadata"
                      />
                    ) : (
                      <ImgWithFallback
                        src={thumbnailSrc}
                        alt={item.room_label || "Property media"}
                        className="aspect-square w-full object-cover"
                        sizes="(max-width: 640px) 31vw, (max-width: 1024px) 22vw, 160px"
                        quality={44}
                      />
                    )}

                    {item.kind === "IMAGE_3D" ? (
                      <span className="absolute bottom-2 left-2 rounded-lg bg-black/70 px-2 py-1 text-[10px] font-semibold text-white">
                        3D
                      </span>
                    ) : null}

                    {item.kind === "IMAGE_360" ? (
                      <span className="absolute bottom-2 right-2 rounded-lg bg-black/70 px-2 py-1 text-[10px] font-semibold text-white">
                        360
                      </span>
                    ) : null}

                    {item.kind === "VIDEO" ? (
                      <span className="absolute bottom-2 right-2 rounded-lg bg-black/70 px-2 py-1 text-[10px] font-semibold text-white">
                        VIDEO
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
