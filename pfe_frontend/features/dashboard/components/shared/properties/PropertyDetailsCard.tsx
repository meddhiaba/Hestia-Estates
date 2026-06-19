"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import MediaViewerFallback from "@/components/ui/MediaViewerFallback";
import type { Property } from "@/lib/models";
import { resolveMediaUrl } from "@/lib/media";
import ImgWithFallback from "@/components/ImgWithFallback";
import PropertyQuestionnaire from "@/features/properties/components/Propertyquestionnaire";
import { composeEmailHref } from "@/lib/email";

const Property360Viewer = dynamic(
  () => import("@/features/properties/components/Property360Viewer"),
  {
    ssr: false,
    loading: () => <MediaViewerFallback label="Loading 360 viewer..." className="bg-gray-100" />,
  },
);

const Property3DViewer = dynamic(
  () => import("@/features/properties/components/Property3DViewer"),
  {
    ssr: false,
    loading: () => <MediaViewerFallback label="Loading 3D viewer..." className="bg-gray-100" />,
  },
);

// ─── Local types ──────────────────────────────────────────────────────────────

type PropertyMedia = NonNullable<Property["media_items"]>[number];
type SupportedMediaKind = "IMAGE_2D" | "IMAGE_360" | "FLOOR_PLAN" | "IMAGE_3D" | "VIDEO";
type MediaGroupKey = SupportedMediaKind;


// ─── Formatters ───────────────────────────────────────────────────────────────

function formatValue(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}

// Formats enum label.
function formatEnumLabel(value: unknown) {
  if (!value) return "—";
  return String(value)
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

// Formats price.
function formatPrice(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return String(value);
  return new Intl.NumberFormat("fr-TN", { maximumFractionDigits: 0 }).format(numeric);
}

// Formats agent.
function formatAgent(property: Property) {
  if (!property.agent) return "—";
  return `${property.agent.first_name} ${property.agent.last_name}`;
}

// Returns coordinates.
function getCoordinates(property: Property) {
  const lat = property.location_coords?.lat;
  const lng = property.location_coords?.lng;
  if (typeof lat !== "number" || !Number.isFinite(lat)) return null;
  if (typeof lng !== "number" || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

// Returns map embed url.
function getMapEmbedUrl(lat: number, lng: number) {
  const delta = 0.008;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${lng - delta}%2C${lat - delta}%2C${lng + delta}%2C${lat + delta}&layer=mapnik&marker=${lat}%2C${lng}`;
}

// Returns map link.
function getMapLink(lat: number, lng: number) {
  return `https://www.google.com/maps?q=${lat},${lng}`;
}

// ─── Media helpers ────────────────────────────────────────────────────────────

function sortMedia(media?: Property["media_items"] | null) {
  if (!Array.isArray(media)) return [];
  return [...media].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}

// Handles group media by kind.
function groupMediaByKind(media?: Property["media_items"] | null) {
  const items = sortMedia(media);
  return {
    IMAGE_2D: items.filter((i) => (i.kind ?? "IMAGE_2D") === "IMAGE_2D"),
    IMAGE_360: items.filter((i) => i.kind === "IMAGE_360"),
    FLOOR_PLAN: items.filter((i) => i.kind === "FLOOR_PLAN"),
    IMAGE_3D: items.filter((i) => i.kind === "IMAGE_3D"),
    VIDEO: items.filter((i) => i.kind === "VIDEO"),
  };
}

// Returns cover media.
function getCoverMedia(media?: Property["media_items"] | null) {
  const items = sortMedia(media);
  return items.find((i) => i.is_cover) || items[0] || null;
}

// Returns kind label.
function getKindLabel(kind?: string | null) {
  switch (kind) {
    case "IMAGE_360": return "360 View";
    case "FLOOR_PLAN": return "Floor Plan";
    case "IMAGE_3D": return "3D Model";
    case "VIDEO": return "Video";
    default: return "Photo";
  }
}

// Returns kind badge classes.
function getKindBadgeClasses(kind?: string | null) {
  switch (kind) {
    case "IMAGE_360": return "border-sky-200 bg-sky-50 text-sky-700";
    case "FLOOR_PLAN": return "border-violet-200 bg-violet-50 text-violet-700";
    case "IMAGE_3D": return "border-amber-200 bg-amber-50 text-amber-700";
    case "VIDEO": return "border-rose-200 bg-rose-50 text-rose-700";
    default: return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
}

// ─── Primitive UI ─────────────────────────────────────────────────────────────

function SectionTitle({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="space-y-1">
      {eyebrow ? (
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-400">
          {eyebrow}
        </div>
      ) : null}
      <h3 className="text-lg font-semibold tracking-tight text-gray-900">{title}</h3>
      {description ? <p className="text-sm leading-relaxed text-gray-500">{description}</p> : null}
    </div>
  );
}

// Renders the meta row component.
function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-gray-100 py-3 last:border-b-0">
      <dt className="text-sm font-medium text-gray-500">{label}</dt>
      <dd className="max-w-[60%] text-right text-sm font-semibold text-gray-900 break-words">{value}</dd>
    </div>
  );
}

// Renders the verification item component.
function VerificationItem({
  label,
  status,
  detail,
}: {
  label: string;
  status: "ok" | "missing";
  detail?: string;
}) {
  const isOk = status === "ok";
  return (
    <div className="relative pl-10">
      <div
        className={`absolute left-0 top-1.5 flex h-6 w-6 items-center justify-center rounded-full border text-sm font-bold ${
          isOk
            ? "border-emerald-300 bg-emerald-50 text-emerald-700"
            : "border-red-300 bg-red-50 text-red-600"
        }`}
      >
        {isOk ? "✓" : "×"}
      </div>
      <div className="space-y-0.5">
        <div className={`text-sm font-semibold ${isOk ? "text-gray-900" : "text-red-700"}`}>{label}</div>
        {detail ? <div className="text-xs text-gray-500">{detail}</div> : null}
      </div>
    </div>
  );
}

// ─── Media components ─────────────────────────────────────────────────────────


function MediaPreview({
  item,
  contain = false,
  className = "",
  showControls = true,
  }: {
    item: PropertyMedia;
    contain?: boolean;
    className?: string;
    showControls?: boolean;
  }) {
    const fallback = "/images/property-placeholder.svg";
    const src = resolveMediaUrl(item);

    if (!src) {
      return (
        <ImgWithFallback
          src={fallback}
          alt={item.room_label || getKindLabel(item.kind)}
          className={`h-full w-full ${contain ? "object-contain" : "object-cover"} ${className}`}
          fallbackSrc={fallback}
        />
      );
    }

    if (item.kind === "IMAGE_360") {
      return (
        <div className={`h-full w-full overflow-hidden ${className}`}>
          <Property360Viewer src={src} alt={item.room_label || "360 view"} className="h-full w-full" fallbackSrc={fallback} />
        </div>
      );
    }

    if (item.kind === "IMAGE_3D") {
      return (
        <div className={`h-full w-full overflow-hidden ${className}`}>
          <Property3DViewer src={src} alt={item.room_label || "3D model"} className="h-full w-full" fallbackSrc={fallback} />
        </div>
      );
    }

    if (item.kind === "VIDEO") {
      return (
        <video
          src={src}
          className={`h-full w-full ${contain ? "object-contain" : "object-cover"} ${className}`}
          controls={showControls}
          muted={!showControls}
          playsInline
          preload="metadata"
        />
      );
    }

    return (
      <ImgWithFallback
        src={src}
        alt={item.room_label || getKindLabel(item.kind)}
        className={`h-full w-full ${contain ? "object-contain" : "object-cover"} ${className}`}
        fallbackSrc={fallback}
      />
    );
}

// Renders the fullscreen media modal component.
function FullscreenMediaModal({ item, onClose }: { item: PropertyMedia | null; onClose: () => void }) {
  useEffect(() => {
    if (!item) return;
    // Handles on key down.
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [item, onClose]);

  if (!item) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between px-5 py-4">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-white">
              {item.room_label || item.area || getKindLabel(item.kind)}
            </div>
            <div className="mt-1 flex flex-wrap gap-2">
              <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getKindBadgeClasses(item.kind)}`}>
                {getKindLabel(item.kind)}
              </span>
              {item.is_cover ? (
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                  Cover
                </span>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/20"
          >
            Close
          </button>
        </div>
        <div className="min-h-0 flex-1 p-4 sm:p-6">
          <div className="h-full overflow-hidden rounded-3xl border border-white/10 bg-black">
            <MediaPreview item={item} contain className="bg-black" />
          </div>
        </div>
      </div>
    </div>
  );
}

// Renders the media category section component.
function MediaCategorySection({
  title,
  description,
  items,
  selectedItemId,
  onSelectItem,
  onOpenFullscreen,
  defaultOpen = false,
}: {
  title: string;
  description?: string;
  items: PropertyMedia[];
  selectedItemId?: string | null;
  onSelectItem: (id: string) => void;
  onOpenFullscreen: (item: PropertyMedia) => void;
  defaultOpen?: boolean;
}) {
  if (items.length === 0) return null;

  const selected =
    items.find((i) => i.id === selectedItemId) ||
    items.find((i) => i.is_cover) ||
    items[0];

  return (
    <details open={defaultOpen} className="group overflow-hidden rounded-3xl border border-gray-200 bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h4 className="text-base font-semibold text-gray-900">{title}</h4>
            <span className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs font-medium text-gray-600">
              {items.length} item{items.length > 1 ? "s" : ""}
            </span>
          </div>
          {description ? <p className="mt-1 text-sm text-gray-500">{description}</p> : null}
        </div>
        <span className="rounded-full border border-gray-200 bg-white px-3 py-1 text-xs font-medium text-gray-600 transition group-open:bg-gray-900 group-open:text-white">
          Toggle
        </span>
      </summary>

      <div className="border-t border-gray-200 px-5 py-5">
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
          <div className="overflow-hidden rounded-3xl border border-gray-200 bg-gray-50">
            <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-gray-900">
                  {selected.room_label || selected.area || getKindLabel(selected.kind)}
                </div>
                <div className="mt-1 flex flex-wrap gap-2">
                  <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getKindBadgeClasses(selected.kind)}`}>
                    {getKindLabel(selected.kind)}
                  </span>
                  {selected.is_cover ? (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                      Cover
                    </span>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenFullscreen(selected)}
                className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-gray-700 transition hover:border-gray-400 hover:bg-gray-50"
              >
                Full screen
              </button>
            </div>
            <div className="aspect-[16/10] bg-gray-100">
              <MediaPreview item={selected} />
            </div>
          </div>

          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              {items.map((item) => {
                const isSelected = item.id === selected.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectItem(item.id)}
                    className={`flex w-full gap-3 rounded-2xl border p-3 text-left transition ${
                      isSelected
                        ? "border-brand bg-brand/5 ring-1 ring-brand/20"
                        : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-gray-200 bg-gray-100">
                      <MediaPreview item={item} showControls={false} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getKindBadgeClasses(item.kind)}`}>
                          {getKindLabel(item.kind)}
                        </span>
                        {item.is_cover ? (
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                            Cover
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-2 truncate text-sm font-medium text-gray-900">
                        {item.room_label || "Untitled media"}
                      </div>
                      <div className="mt-1 text-xs text-gray-500">{item.area || "OTHER"}</div>
                      <div className="mt-1 text-xs text-gray-400">Order #{item.sort_order ?? 0}</div>
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-xs leading-5 text-gray-500">
              Select any asset in this category to inspect it in the main viewer.
            </p>
          </div>
        </div>
      </div>
    </details>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

export default function PropertyDetailsCard({ property }: { property: Property }) {
  const coords = getCoordinates(property);
  const sortedMedia = useMemo(() => sortMedia(property.media_items), [property.media_items]);
  const mediaGroups = useMemo(() => groupMediaByKind(property.media_items), [property.media_items]);
  const coverMedia = useMemo(() => getCoverMedia(property.media_items), [property.media_items]);

  const [selectedByCategory, setSelectedByCategory] = useState<Record<MediaGroupKey, string | null>>({
    IMAGE_2D: mediaGroups.IMAGE_2D[0]?.id ?? null,
    IMAGE_360: mediaGroups.IMAGE_360[0]?.id ?? null,
    FLOOR_PLAN: mediaGroups.FLOOR_PLAN[0]?.id ?? null,
    IMAGE_3D: mediaGroups.IMAGE_3D[0]?.id ?? null,
    VIDEO: mediaGroups.VIDEO[0]?.id ?? null,
  });

  const [fullscreenItem, setFullscreenItem] = useState<PropertyMedia | null>(null);

  const missingChecks = useMemo(() => {
    const items = [
      {
        key: "assets",
        label: "Assets",
        status: sortedMedia.length > 0 ? "ok" : "missing",
        detail: sortedMedia.length > 0
          ? `${sortedMedia.length} media item${sortedMedia.length > 1 ? "s" : ""} available`
          : "No media uploaded",
      },
      {
        key: "cover",
        label: "Cover media",
        status: Boolean(coverMedia) ? "ok" : "missing",
        detail: coverMedia ? "Main representative media exists" : "No cover media available",
      },
      {
        key: "coordinates",
        label: "Coordinates",
        status: Boolean(coords) ? "ok" : "missing",
        detail: coords
          ? `Latitude ${coords.lat} • Longitude ${coords.lng}`
          : "Latitude and longitude are missing or invalid",
      },
      {
        key: "agent",
        label: "Assigned agent",
        status: Boolean(property.agent) ? "ok" : "missing",
        detail: property.agent ? formatAgent(property) : "No agent assigned",
      },
      {
        key: "classification",
        label: "Classification fields",
        status: Boolean(property.offer_type && property.transaction_type && property.type && property.status)
          ? "ok" : "missing",
        detail: Boolean(property.offer_type && property.transaction_type && property.type && property.status)
          ? "Offer, transaction, type, and status are all filled"
          : "One or more classification fields are missing",
      },
      {
        key: "commercial",
        label: "Commercial fields",
        status: Boolean(property.title && property.price) ? "ok" : "missing",
        detail: Boolean(property.title && property.price)
          ? "Title and price are present"
          : "Title or price is missing",
      },
      {
        key: "description",
        label: "Description",
        status: Boolean(property.description?.trim()) ? "ok" : "missing",
        detail: property.description?.trim() ? "Description present" : "Description is missing",
      },
      {
        key: "location",
        label: "Address",
        status: Boolean(property.address?.trim()) ? "ok" : "missing",
        detail: property.address?.trim() ? formatValue(property.address) : "Address is missing",
      },
    ] as const;
    return items;
  }, [coords, coverMedia, property, sortedMedia.length]);

  const missingCount = missingChecks.filter((i) => i.status === "missing").length;
  const reviewReady = missingCount === 0;

  return (
    <>
      <section className="w-full max-w-none space-y-6">
        {/*this line prints the proeprty object */}
        {/* <pre>{JSON.stringify(property, null, 2)}</pre> */}

        {/* ── Alert banner ── */}
        {missingCount > 0 ? (
          <a
            href="#verification-queue"
            className="flex items-start justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-900 transition hover:bg-amber-100"
          >
            <div>
              <div className="font-semibold">
                {missingCount} verification {missingCount > 1 ? "items need" : "item needs"} attention
              </div>
              <div className="mt-1 text-amber-800">
                Click to jump to the verification queue and review what is missing.
              </div>
            </div>
            <span className="shrink-0 rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-semibold text-amber-800">
              Review
            </span>
          </a>
        ) : null}

        {/* ── Hero card ── */}
        <div className="overflow-hidden rounded-[28px] border border-gray-200 bg-white">
          <div className="grid gap-0 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.75fr)]">

            {/* Left: title + stat chips */}
            <div className="space-y-5 p-6 sm:p-8">
              <div className="space-y-1">
                <h2 className="text-2xl font-semibold tracking-tight text-gray-900 sm:text-3xl">
                  {property.title}
                </h2>
                <p className="text-sm text-gray-500">{formatValue(property.address)}</p>
              </div>

              <div className="rounded-2xl border border-gray-200 bg-white px-5 py-4 shadow-sm">
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-400">
                  Listed Price
                </div>
                <div className="mt-1 text-3xl font-semibold tracking-tight text-gray-900">
                  {formatPrice(property.price)}
                </div>
                <div className="text-sm text-gray-400">TND</div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className={`rounded-2xl border px-4 py-3 ${reviewReady ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">Review Status</div>
                  <div className={`mt-1 text-sm font-semibold ${reviewReady ? "text-emerald-700" : "text-amber-700"}`}>
                    {reviewReady ? "Ready" : "Attention needed"}
                  </div>
                </div>

                <div className="rounded-2xl border border-gray-200 bg-white px-4 py-3">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">Media Coverage</div>
                  <div className="mt-1 text-sm font-semibold text-gray-900">
                    {sortedMedia.length} asset{sortedMedia.length !== 1 ? "s" : ""}
                  </div>
                </div>

                <div className={`rounded-2xl border px-4 py-3 ${coords ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">Location Data</div>
                  <div className={`mt-1 text-sm font-semibold ${coords ? "text-emerald-700" : "text-amber-700"}`}>
                    {coords ? "Coordinates present" : "Coordinates missing"}
                  </div>
                </div>

                {/* Questionnaire chip — new */}
                <div className={`rounded-2xl border px-4 py-3 ${
                  property.has_questionnaire ? "border-sky-200 bg-sky-50" : "border-gray-200 bg-gray-50"
                }`}>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">Questionnaire</div>
                  <div className={`mt-1 text-sm font-semibold ${property.has_questionnaire ? "text-sky-700" : "text-gray-500"}`}>
                    {property.has_questionnaire
                      ? `${property.questionnaire?.questions?.length ?? 0} question${(property.questionnaire?.questions?.length ?? 0) !== 1 ? "s" : ""}`
                      : "Not configured"}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: cover image */}
            <div className="space-y-4 border-t border-gray-200 bg-gray-50 p-5 xl:border-l xl:border-t-0">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-400">
                    Cover Media
                  </div>
                  <h3 className="mt-0.5 text-base font-semibold text-gray-900">Property cover media</h3>
                  <p className="mt-0.5 text-xs text-gray-500">Primary media used to represent the listing.</p>
                </div>
                <span className="shrink-0 rounded-full border border-gray-200 bg-white px-3 py-1 text-xs font-medium text-gray-600">
                  {property.media_items?.length ?? 0} media
                </span>
              </div>

              <div className="aspect-[16/10] overflow-hidden rounded-2xl border border-gray-200 bg-gray-100">
                {coverMedia ? (
                  <MediaPreview item={coverMedia} />
                ) : (
                  <ImgWithFallback
                    src="/images/property-placeholder.svg"
                    alt="Property placeholder"
                    className="h-full w-full object-cover"
                    fallbackSrc="/images/property-placeholder.svg"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-gray-200 bg-white p-4">
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">
                    Asset Categories
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                      Photos {mediaGroups.IMAGE_2D.length}
                    </span>
                    <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-700">
                      360 {mediaGroups.IMAGE_360.length}
                    </span>
                    <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-700">
                      Plans {mediaGroups.FLOOR_PLAN.length}
                    </span>
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
                      3D {mediaGroups.IMAGE_3D.length}
                    </span>
                    <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700">
                      Video {mediaGroups.VIDEO.length}
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-gray-200 bg-white p-4">
                  <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">
                    Listing Control
                  </div>
                  <div className="text-sm font-semibold text-gray-900">
                    {reviewReady
                      ? "All key checks are present"
                      : `${missingCount} issue${missingCount > 1 ? "s" : ""} to review`}
                  </div>
                  <div className="mt-1 text-xs text-gray-500">Use the verification queue below.</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Main content grid ── */}
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">

          {/* ── Left column ── */}
          <div className="space-y-6">

            {/* Property overview */}
            <div className="rounded-[28px] border border-gray-200 bg-white px-6 py-6">
              <SectionTitle
                eyebrow="Overview"
                title="Property overview"
                description="Grouped by category so admin can validate related information more quickly."
              />
              <div className="mt-6 grid gap-6 xl:grid-cols-2">
                <div className="rounded-3xl border border-gray-200 bg-gray-50 p-5">
                  <div className="text-sm font-semibold text-gray-900">Classification</div>
                  <dl className="mt-3">
                    <MetaRow label="Offer Type" value={formatEnumLabel(property.offer_type)} />
                    <MetaRow label="Transaction Type" value={formatEnumLabel(property.transaction_type)} />
                    <MetaRow label="Property Type" value={formatEnumLabel(property.type)} />
                    <MetaRow label="Status" value={formatEnumLabel(property.status)} />
                  </dl>
                </div>

                <div className="rounded-3xl border border-gray-200 bg-gray-50 p-5">
                  <div className="text-sm font-semibold text-gray-900">Commercial</div>
                  <dl className="mt-3">
                    <MetaRow label="Title" value={formatValue(property.title)} />
                    <MetaRow label="Price" value={formatPrice(property.price)} />
                    <MetaRow label="Description" value={property.description ? "Present" : "Missing"} />
                  </dl>
                </div>

                <div className="rounded-3xl border border-gray-200 bg-gray-50 p-5">
                  <div className="text-sm font-semibold text-gray-900">Location</div>
                  <dl className="mt-3">
                    <MetaRow label="Address" value={formatValue(property.address)} />
                    <MetaRow label="Gouvernorate" value={formatEnumLabel(property.gouvernorats)} />
                    <MetaRow label="Latitude" value={coords ? String(coords.lat) : "—"} />
                    <MetaRow label="Longitude" value={coords ? String(coords.lng) : "—"} />
                  </dl>
                </div>

                <div className="rounded-3xl border border-gray-200 bg-gray-50 p-5">
                  <div className="text-sm font-semibold text-gray-900">Structure & Assignment</div>
                  <dl className="mt-3">
                    <MetaRow label="Surface" value={property.surface ? `${formatValue(property.surface)} m²` : "—"} />
                    <MetaRow label="Bathrooms" value={formatValue(property.bathrooms)} />
                    <MetaRow label="Floors" value={formatValue(property.number_floors)} />
                    <MetaRow label="Assigned Agent" value={formatAgent(property)} />
                  </dl>
                </div>
              </div>
            </div>

            {/* Media library */}
            <div className="rounded-[28px] border border-gray-200 bg-white px-6 py-6">
              <SectionTitle
                eyebrow="Media Library"
                title="Grouped visual assets"
                description="Assets are separated by category, selectable inside each category, and can be opened in full screen."
              />
              <div className="mt-6 space-y-4">
                <MediaCategorySection
                  title="Photos"
                  description="Standard listing imagery and room documentation."
                  items={mediaGroups.IMAGE_2D}
                  selectedItemId={selectedByCategory.IMAGE_2D}
                  onSelectItem={(id) => setSelectedByCategory((p) => ({ ...p, IMAGE_2D: id }))}
                  onOpenFullscreen={setFullscreenItem}
                  defaultOpen
                />
                <MediaCategorySection
                  title="360 Views"
                  description="Immersive panorama assets for virtual inspection."
                  items={mediaGroups.IMAGE_360}
                  selectedItemId={selectedByCategory.IMAGE_360}
                  onSelectItem={(id) => setSelectedByCategory((p) => ({ ...p, IMAGE_360: id }))}
                  onOpenFullscreen={setFullscreenItem}
                />
                <MediaCategorySection
                  title="Floor Plans"
                  description="Layout and structure references."
                  items={mediaGroups.FLOOR_PLAN}
                  selectedItemId={selectedByCategory.FLOOR_PLAN}
                  onSelectItem={(id) => setSelectedByCategory((p) => ({ ...p, FLOOR_PLAN: id }))}
                  onOpenFullscreen={setFullscreenItem}
                />
                <MediaCategorySection
                  title="3D Models"
                  description="Interactive model assets."
                  items={mediaGroups.IMAGE_3D}
                  selectedItemId={selectedByCategory.IMAGE_3D}
                  onSelectItem={(id) => setSelectedByCategory((p) => ({ ...p, IMAGE_3D: id }))}
                  onOpenFullscreen={setFullscreenItem}
                />
                <MediaCategorySection
                  title="Videos"
                  description="Playable walkthroughs and video tours."
                  items={mediaGroups.VIDEO}
                  selectedItemId={selectedByCategory.VIDEO}
                  onSelectItem={(id) => setSelectedByCategory((p) => ({ ...p, VIDEO: id }))}
                  onOpenFullscreen={setFullscreenItem}
                />
                {!property.media_items?.length ? (
                  <div className="rounded-3xl border border-dashed border-gray-300 bg-gray-50 px-5 py-10 text-center text-sm text-gray-500">
                    No media available for this property.
                  </div>
                ) : null}
              </div>
            </div>

            {/* Questionnaire — only rendered when has_questionnaire is true */}
            {property.has_questionnaire && property.questionnaire ? (
              <>
                <PropertyQuestionnaire
                  mode="display"
                  questionnaire={property.questionnaire}
                  hasQuestionnaire={property.has_questionnaire}
                />

                {/* Client / answer mode — fully interactive, fires onSubmit with a typed payload */}
                {/* <PropertyQuestionnaire
                  mode="answer"
                  questionnaire={property.questionnaire}
                  hasQuestionnaire={property.has_questionnaire}
                  isSubmitting={isLoading}
                  onSubmit={async (payload) => {
                    setIsLoading(true);
                    try {
                      await fetch(`/api/properties/${property.id}/questionnaire/submit`, {
                        method: "POST",
                        body: JSON.stringify(payload),
                      });
                    } finally {
                      setIsLoading(false);
                    }
                  }}
                /> */}
              </>
            ) : null}

          </div>

          {/* ── Right aside ── */}
          <aside className="space-y-6 xl:sticky xl:top-6 xl:self-start">

            {/* Map */}
            <div className="overflow-hidden rounded-[28px] border border-gray-200 bg-white">
              <div className="border-b border-gray-200 px-6 py-5">
                <SectionTitle
                  eyebrow="Coordinates"
                  title="Map and coordinates"
                  description="Used to verify that the recorded position matches the listing location."
                />
              </div>

              {coords ? (
                <>
                  <div className="aspect-[4/3] w-full bg-gray-100">
                    <iframe
                      title="Property location map"
                      src={getMapEmbedUrl(coords.lat, coords.lng)}
                      className="h-full w-full border-0"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                  <div className="grid gap-4 px-6 py-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-400">Latitude</div>
                        <div className="mt-2 text-sm font-medium text-gray-900">{coords.lat}</div>
                      </div>
                      <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-400">Longitude</div>
                        <div className="mt-2 text-sm font-medium text-gray-900">{coords.lng}</div>
                      </div>
                    </div>
                    <a
                      href={getMapLink(coords.lat, coords.lng)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-12 w-full items-center justify-center rounded-2xl border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 transition hover:border-gray-400 hover:bg-gray-50"
                    >
                      Open larger map
                    </a>
                  </div>
                </>
              ) : (
                <div className="px-6 py-10 text-sm text-gray-500">
                  No valid coordinates were provided for this property.
                </div>
              )}
            </div>

            {/* Agent */}
            <div className="rounded-[28px] border border-gray-200 bg-white px-6 py-6">
              <SectionTitle
                eyebrow="Assigned Agent"
                title="Agent summary"
                description="Concise ownership details for administrative review."
              />
              <div className="mt-5">
                <div className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-4">
                  <div className="text-sm font-semibold text-gray-900">{formatAgent(property)}</div>
                  <div className="mt-1 text-xs text-gray-500">
                    {property.agent ? "Agent is assigned to this property." : "No agent assigned yet."}
                  </div>
                  {property.agent?.email ? (
                    <div className="mt-2 text-xs text-gray-400">
                      <a
                        href={composeEmailHref({
                          to: property.agent.email,
                          subject: `Property admin review: ${property.title}`,
                          body: `Hello ${property.agent.first_name},\n\nA review update is needed for this listing:\n- Property ID: ${property.id}\n- Title: ${property.title}\n\nDetails:\n`,
                          preferGmail: true,
                        })}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:underline"
                      >
                        {property.agent.email}
                      </a>
                    </div>
                  ) : null}
                  {property.agent?.phone ? (
                    <div className="mt-0.5 text-xs text-gray-400">{property.agent.phone}</div>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Verification queue */}
            <div id="verification-queue" className="rounded-[28px] border border-gray-200 bg-white px-6 py-6">
              <SectionTitle
                eyebrow="Verification Queue"
                title="Review checklist"
                description="A quick structure check for the most important listing elements."
              />

              <div className="mt-6 space-y-6">
                <div className="relative pl-5">
                  <div className="absolute bottom-[-8px] left-[11px] top-6 w-px bg-gray-200" />
                  <VerificationItem
                    label="Assets"
                    status={
                      missingChecks.find((i) => i.key === "assets")?.status === "ok" &&
                      missingChecks.find((i) => i.key === "cover")?.status === "ok"
                        ? "ok" : "missing"
                    }
                    detail={
                      missingChecks.find((i) => i.key === "assets")?.status === "ok"
                        ? `${sortedMedia.length} asset${sortedMedia.length > 1 ? "s" : ""} uploaded`
                        : "Missing media coverage"
                    }
                  />
                </div>

                <div className="relative pl-5">
                  <div className="absolute bottom-[-8px] left-[11px] top-6 w-px bg-gray-200" />
                  <VerificationItem
                    label="Coordinates"
                    status={missingChecks.find((i) => i.key === "coordinates")?.status ?? "missing"}
                    detail={coords ? `Lat ${coords.lat}, Lng ${coords.lng}` : "Latitude and longitude are missing"}
                  />
                </div>

                <div className="relative pl-5">
                  <div className="absolute bottom-[-8px] left-[11px] top-6 w-px bg-gray-200" />
                  <VerificationItem
                    label="Assigned agent"
                    status={missingChecks.find((i) => i.key === "agent")?.status ?? "missing"}
                    detail={property.agent ? formatAgent(property) : "Agent details missing"}
                  />
                </div>

                <div className="relative pl-5">
                  <VerificationItem
                    label="Features"
                    status={
                      missingChecks.find((i) => i.key === "classification")?.status === "ok" &&
                      missingChecks.find((i) => i.key === "commercial")?.status === "ok" &&
                      missingChecks.find((i) => i.key === "description")?.status === "ok" &&
                      missingChecks.find((i) => i.key === "location")?.status === "ok"
                        ? "ok" : "missing"
                    }
                    detail={
                      missingChecks.find((i) => i.key === "classification")?.status === "ok" &&
                      missingChecks.find((i) => i.key === "commercial")?.status === "ok" &&
                      missingChecks.find((i) => i.key === "description")?.status === "ok" &&
                      missingChecks.find((i) => i.key === "location")?.status === "ok"
                        ? "Title, description, address, pricing, and classification are present"
                        : "One or more core property fields are missing"
                    }
                  />
                </div>

                <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
                    Missing items
                  </div>
                  <div className="mt-3 space-y-2">
                    {missingChecks.filter((i) => i.status === "missing").length === 0 ? (
                      <div className="text-sm font-medium text-emerald-700">
                        Everything required in this review checklist is present.
                      </div>
                    ) : (
                      missingChecks
                        .filter((i) => i.status === "missing")
                        .map((item) => (
                          <div
                            key={item.key}
                            className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                          >
                            <span className="font-semibold">{item.label}:</span> {item.detail}
                          </div>
                        ))
                    )}
                  </div>
                </div>
              </div>
            </div>

          </aside>
        </div>
      </section>

      <FullscreenMediaModal item={fullscreenItem} onClose={() => setFullscreenItem(null)} />
    </>
  );
}
