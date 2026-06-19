"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {DndContext,PointerSensor,closestCenter,useSensor,useSensors,type DragEndEvent,} from "@dnd-kit/core";
import {SortableContext,arrayMove,rectSortingStrategy,useSortable,} from "@dnd-kit/sortable";
import { CSS as DndCss } from "@dnd-kit/utilities";

import { apiFetchClient } from "@/lib/api/client";
import { toDisplayError } from "@/lib/api/error-display";
import { googleMapsEmbedUrl, googleMapsSearchUrl } from "@/lib/maps";
import { resolveMediaUrl } from "@/lib/media";
import ImgWithFallback from "@/components/ImgWithFallback";
import MediaViewerFallback from "@/components/ui/MediaViewerFallback";

import type {AgentSummary,Property,PropertyGouvernorate,PropertyOfferType,PropertyStatus,PropertyTransactionType,PropertyType,PropertyMedia,} from "@/lib/models";

const OFFER_TYPES: PropertyOfferType[] = ["ACTIVE", "SUSPENDED"];
const TRANSACTION_TYPES: PropertyTransactionType[] = ["SALE", "RENT"];
const PROPERTY_TYPES: PropertyType[] = ["APARTMENT", "HOUSE", "VILLA", "LAND", "COMMERCIAL"];
const PROPERTY_STATUSES: PropertyStatus[] = ["AVAILABLE", "UNDER_OFFER", "SOLD", "RENTED"];
const GOUVERNORATES: PropertyGouvernorate[] = ["ARIANA","BEJA","BEN_AROUS","BIZERTE","GABES","GAFSA","JENDOUBA","KAIROUAN","KASSERINE","KEBILI","KEF","MAHDIA","MANOUBA","MEDENINE","MONASTIR","NABEUL","SFAX","SIDI_BOUZID","SILIANA","SOUSSE","TATAOUINE","TOZEUR","TUNIS","ZAGHOUAN",];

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

type PropertyFormMode = "create" | "edit";
type SupportedMediaKind = "IMAGE_2D" | "IMAGE_360" | "FLOOR_PLAN" | "IMAGE_3D" | "VIDEO";
type PropertyMediaArea =
  | "EXTERIOR"
  | "LIVING_ROOM"
  | "DINING_ROOM"
  | "KITCHEN"
  | "MASTER_BEDROOM"
  | "BEDROOM"
  | "BATHROOM"
  | "GARAGE"
  | "GARDEN"
  | "BALCONY"
  | "TERRACE"
  | "HALLWAY"
  | "STAIRCASE"
  | "BASEMENT"
  | "ROOF"
  | "OFFICE"
  | "OTHER";

const PROPERTY_MEDIA_AREAS: readonly PropertyMediaArea[] = [
  "EXTERIOR",
  "LIVING_ROOM",
  "DINING_ROOM",
  "KITCHEN",
  "MASTER_BEDROOM",
  "BEDROOM",
  "BATHROOM",
  "GARAGE",
  "GARDEN",
  "BALCONY",
  "TERRACE",
  "HALLWAY",
  "STAIRCASE",
  "BASEMENT",
  "ROOF",
  "OFFICE",
  "OTHER",
];

type FormMediaItem = {
  client_id: string;
  persisted_id?: string;
  file?: File;
  preview_url?: string | null;
  existing_media?: PropertyMedia;
  kind: SupportedMediaKind;
  area: PropertyMediaArea;
  room_label: string;
  is_cover: boolean;
  removed: boolean;
  sort_order: number;
};

//new models  for questionnaire
type QuestionType = "TEXT" | "TEXTAREA" | "SINGLE_CHOICE" | "MULTIPLE_CHOICE";

type FormOption = {
  id: string;
  text: string;
  order_index: number;
};

type FormQuestion = {
  id: string;
  text: string;
  type: QuestionType;
  is_required: boolean;
  order_index: number;
  options: FormOption[];
};

const PROPERTY_CREATE_DRAFT_KEY = "dashboard:property-create:draft:v1";
const LocationPickerMap = dynamic(() => import("./LocationPickerMap"), { ssr: false });

type PropertyMediaDraftItem = {
  client_id: string;
  kind: SupportedMediaKind;
  area: PropertyMediaArea;
  room_label: string;
  is_cover: boolean;
  removed: boolean;
  sort_order: number;
};

type PropertyCreateDraft = {
  title: string;
  description: string;
  offer_type: PropertyOfferType;
  transaction_type: PropertyTransactionType;
  type: PropertyType;
  price: string;
  address: string;
  status: PropertyStatus;
  gouvernorats: PropertyGouvernorate | "";
  bathrooms: string;
  number_floors: string;
  surface: string;
  agent_id: string;
  latitude: string;
  longitude: string;
  has_questionnaire: boolean;
  questions: FormQuestion[];
  media_items: PropertyMediaDraftItem[];
  active_preview_id: string | null;
};

// Handles as string.
function asString(value: string | number | null | undefined) {
  return value === null || value === undefined ? "" : String(value);
}

// Handles to number string.
function toNumberString(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? String(parsed) : trimmed;
}

// Normalizes lat lng.
function normalizeLatLng(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? String(parsed) : trimmed;
}

// Formats coordinate.
function formatCoordinate(value: number) {
  return value.toFixed(6).replace(/\.?0+$/, "");
}

// Parses coordinate.
function parseCoordinate(value: string, min: number, max: number) {
  const normalized = value.trim().replace(",", ".");
  if (!normalized) return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  if (parsed < min || parsed > max) return null;
  return parsed;
}

// Builds location map query.
function buildLocationMapQuery({
  lat,
  lng,
  address,
  title,
}: {
  lat: number | null;
  lng: number | null;
  address: string;
  title: string;
}) {
  if (lat != null && lng != null) return `${lat},${lng}`;
  if (address.trim()) return address.trim();
  if (title.trim()) return title.trim();
  return null;
}

// Creates client id.
function makeClientId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `media_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

// Creates draft id.
function makeDraftId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `draft_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

// Escapes selector value.
function escapeSelectorValue(value: string) {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/["\\]/g, "\\$&");
}

// Handles to supported kind.
function toSupportedKind(kind?: string | null): SupportedMediaKind {
  if (kind === "IMAGE_360") return "IMAGE_360";
  if (kind === "FLOOR_PLAN") return "FLOOR_PLAN";
  if (kind === "IMAGE_3D") return "IMAGE_3D";
  if (kind === "VIDEO") return "VIDEO";
  return "IMAGE_2D";
}

// Handles to media area.
function toMediaArea(area?: string | null): PropertyMediaArea {
  if (area && PROPERTY_MEDIA_AREAS.includes(area as PropertyMediaArea)) {
    return area as PropertyMediaArea;
  }
  return "OTHER";
}

// Returns area label.
function getAreaLabel(area: PropertyMediaArea) {
  return area
    .toLowerCase()
    .split("_")
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

// Handles is question type.
function isQuestionType(value: unknown): value is QuestionType {
  return value === "TEXT" || value === "TEXTAREA" || value === "SINGLE_CHOICE" || value === "MULTIPLE_CHOICE";
}

// Normalizes draft questions.
function normalizeDraftQuestions(input: unknown): FormQuestion[] {
  if (!Array.isArray(input)) return [];

  return input.map((question, index) => {
    const raw = typeof question === "object" && question ? (question as Record<string, unknown>) : {};
    const type: QuestionType = isQuestionType(raw.type) ? raw.type : "TEXT";
    const rawOptions = Array.isArray(raw.options) ? raw.options : [];

    return {
      id: typeof raw.id === "string" && raw.id ? raw.id : makeDraftId(),
      text: typeof raw.text === "string" ? raw.text : "",
      type,
      is_required: Boolean(raw.is_required),
      order_index: Number.isFinite(Number(raw.order_index)) ? Number(raw.order_index) : index,
      options: rawOptions.map((option, optionIndex) => {
        const rawOption = typeof option === "object" && option ? (option as Record<string, unknown>) : {};
        return {
          id: typeof rawOption.id === "string" && rawOption.id ? rawOption.id : makeDraftId(),
          text: typeof rawOption.text === "string" ? rawOption.text : "",
          order_index: Number.isFinite(Number(rawOption.order_index))
            ? Number(rawOption.order_index)
            : optionIndex,
        };
      }),
    };
  });
}

// Normalizes draft media items.
function normalizeDraftMediaItems(input: unknown): FormMediaItem[] {
  if (!Array.isArray(input)) return [];

  const items = input.map((item, index) => {
    const raw = typeof item === "object" && item ? (item as Record<string, unknown>) : {};
    const kind = toSupportedKind(typeof raw.kind === "string" ? raw.kind : null);
    const area = toMediaArea(typeof raw.area === "string" ? raw.area : null);

    return {
      client_id: typeof raw.client_id === "string" && raw.client_id ? raw.client_id : makeClientId(),
      kind,
      area,
      room_label: typeof raw.room_label === "string" ? raw.room_label : "",
      is_cover: Boolean(raw.is_cover),
      removed: Boolean(raw.removed),
      sort_order: Number.isFinite(Number(raw.sort_order)) ? Number(raw.sort_order) : index,
    } satisfies FormMediaItem;
  });

  return reorderWithSortOrder(ensureSingleCover(items));
}

// Builds initial media.
function buildInitialMedia(property?: Property): FormMediaItem[] {
  const items = Array.isArray(property?.media_items) ? property!.media_items! : [];
  const sorted = [...items].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  return sorted.map((item, index) => ({
    // Use a stable id for server/client hydration on edit pages.
    client_id: item.id || `existing-media-${index}`,
    persisted_id: item.id,
    existing_media: item,
    preview_url: resolveMediaUrl(item),
    kind: toSupportedKind(item.kind),
    area: toMediaArea(item.area),
    room_label: item.room_label || "",
    is_cover: Boolean(item.is_cover),
    removed: false,
    sort_order: item.sort_order ?? index,
  }));
}

// Handles reorder with sort order.
function reorderWithSortOrder(items: FormMediaItem[]) {
  return items.map((item, index) => ({
    ...item,
    sort_order: index,
  }));
}

// Ensures single cover.
function ensureSingleCover(items: FormMediaItem[]) {
  const visible = items.filter((item) => !item.removed);
  if (visible.length === 0) return items;

  const hasCover = visible.some((item) => item.is_cover);
  if (hasCover) return items;

  const firstVisibleId = visible[0].client_id;
  return items.map((item) =>
    item.client_id === firstVisibleId ? { ...item, is_cover: true } : { ...item, is_cover: false },
  );
}

// Returns accept for kind.
function getAcceptForKind(kind: SupportedMediaKind) {
  switch (kind) {
    case "IMAGE_3D":
      return ".glb,.gltf,.obj,model/gltf-binary,model/gltf+json,model/obj,text/plain,application/octet-stream";
    case "VIDEO":
      return ".mp4,.webm,.mov,.m4v,video/mp4,video/webm,video/quicktime";
    case "IMAGE_360":
      return ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";
    case "FLOOR_PLAN":
      return ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";
    case "IMAGE_2D":
    default:
      return ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";
  }
}

// Returns kind label.
function getKindLabel(kind: SupportedMediaKind) {
  switch (kind) {
    case "IMAGE_360":
      return "360 View";
    case "FLOOR_PLAN":
      return "Floor Plan";
    case "IMAGE_3D":
      return "3D Model";
    case "VIDEO":
      return "Video";
    case "IMAGE_2D":
    default:
      return "Photo";
  }
}

// Returns kind badge classes.
function getKindBadgeClasses(kind: SupportedMediaKind) {
  switch (kind) {
    case "IMAGE_360":
      return "bg-sky-100 text-sky-700 border-sky-200";
    case "FLOOR_PLAN":
      return "bg-violet-100 text-violet-700 border-violet-200";
    case "IMAGE_3D":
      return "bg-amber-100 text-amber-700 border-amber-200";
    case "VIDEO":
      return "bg-rose-100 text-rose-700 border-rose-200";
    case "IMAGE_2D":
    default:
      return "bg-emerald-100 text-emerald-700 border-emerald-200";
  }
}

// Handles revoke blob url.
function revokeBlobUrl(url?: string | null) {
  if (url?.startsWith("blob:")) {
    URL.revokeObjectURL(url);
  }
}

// Renders the media preview component.
function MediaPreview({
  kind,
  src,
  alt,
  className = "",
}: {
  kind: SupportedMediaKind;
  src: string | null;
  alt: string;
  className?: string;
}) {
  const fallback = "/images/property-placeholder.svg";

  if (!src) {
    return (
      <ImgWithFallback
        src={fallback}
        alt={alt}
        className={`h-full w-full object-cover ${className}`}
        fallbackSrc={fallback}
      />
    );
  }

  if (kind === "IMAGE_360") {
    return (
      <Property360Viewer
        src={src}
        alt={alt}
        className={className || "h-full w-full"}
        fallbackSrc={fallback}
      />
    );
  }

  if (kind === "IMAGE_3D") {
    return (
      <Property3DViewer
        src={src}
        alt={alt}
        className={className || "h-full w-full"}
        fallbackSrc={fallback}
      />
    );
  }

  if (kind === "VIDEO") {
    return (
      <video
        src={src}
        className={`h-full w-full object-cover ${className}`}
        controls
        playsInline
        preload="metadata"
      />
    );
  }

  return (
    <ImgWithFallback
      src={src}
      alt={alt}
      className={`h-full w-full object-cover ${className}`}
      fallbackSrc={fallback}
    />
  );
}

// Renders the thumbnail preview component.
function ThumbnailPreview({
  kind,
  src,
  alt,
}: {
  kind: SupportedMediaKind;
  src: string | null;
  alt: string;
}) {
  const fallback = "/images/property-placeholder.svg";

  if (kind === "IMAGE_3D") {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gray-100 text-xs font-semibold uppercase tracking-wide text-gray-600">
        3D model
      </div>
    );
  }

  if (kind === "VIDEO") {
    return (
      <div className="relative h-full w-full bg-black">
        {src ? (
          <video
            src={src}
            className="h-full w-full object-cover"
            muted
            playsInline
            preload="metadata"
          />
        ) : (
          <ImgWithFallback
            src={fallback}
            alt={alt}
            className="h-full w-full object-cover"
            fallbackSrc={fallback}
          />
        )}
        <span className="absolute bottom-2 right-2 rounded-lg bg-black/70 px-2 py-1 text-[10px] font-semibold text-white">
          VIDEO
        </span>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      <ImgWithFallback
        src={src || fallback}
        alt={alt}
        className="h-full w-full object-cover"
        fallbackSrc={fallback}
      />
      {kind === "IMAGE_360" ? (
        <span className="absolute bottom-2 right-2 rounded-lg bg-black/70 px-2 py-1 text-[10px] font-semibold text-white">
          360
        </span>
      ) : null}
    </div>
  );
}

// Renders the property form component.
export default function PropertyForm({
  mode,
  property,
  agents,
}: {
  mode: PropertyFormMode;
  property?: Property;
  agents: AgentSummary[];
}) {
  const router = useRouter();

  const [title, setTitle] = useState(property?.title ?? "");
  const [description, setDescription] = useState(property?.description ?? "");
  const [offerType, setOfferType] = useState<PropertyOfferType>(property?.offer_type ?? "ACTIVE");
  const [transactionType, setTransactionType] = useState<PropertyTransactionType>(property?.transaction_type ?? "SALE",);
  const [type, setType] = useState<PropertyType>(property?.type ?? "APARTMENT");
  const [price, setPrice] = useState(asString(property?.price));
  const [address, setAddress] = useState(property?.address ?? "");
  const [status, setStatus] = useState<PropertyStatus>(property?.status ?? "AVAILABLE");
  const [gouvernorats, setGouvernorats] = useState<PropertyGouvernorate | "">(property?.gouvernorats ?? "",);
  const [bathrooms, setBathrooms] = useState(asString(property?.bathrooms));
  const [numberFloors, setNumberFloors] = useState(asString(property?.number_floors));
  const [surface, setSurface] = useState(asString(property?.surface));
  const [agentId, setAgentId] = useState(property?.agent_id ?? "");
  const [latitude, setLatitude] = useState(asString(property?.location_coords?.lat));
  const [longitude, setLongitude] = useState(asString(property?.location_coords?.lng));

  const [hasQuestionnaire, setHasQuestionnaire] = useState(false);
  const [questions, setQuestions] = useState<FormQuestion[]>([]);

  const [mediaItems, setMediaItems] = useState<FormMediaItem[]>(() => buildInitialMedia(property));
  const [activePreviewId, setActivePreviewId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftReady, setDraftReady] = useState(mode !== "create");
  const mediaItemsRef = useRef<FormMediaItem[]>(mediaItems);
  const mediaListRef = useRef<HTMLDivElement | null>(null);

  const parsedLatitude = useMemo(() => parseCoordinate(latitude, -90, 90), [latitude]);
  const parsedLongitude = useMemo(() => parseCoordinate(longitude, -180, 180), [longitude]);
  const hasAnyCoordinateInput = useMemo(
    () => latitude.trim().length > 0 || longitude.trim().length > 0,
    [latitude, longitude],
  );
  const hasValidCoordinatePair = parsedLatitude != null && parsedLongitude != null;
  const locationMapQuery = useMemo(
    () =>
      buildLocationMapQuery({
        lat: parsedLatitude,
        lng: parsedLongitude,
        address,
        title,
      }),
    [parsedLatitude, parsedLongitude, address, title],
  );
  const locationMapEmbed = useMemo(
    () => (locationMapQuery ? googleMapsEmbedUrl(locationMapQuery, hasValidCoordinatePair ? 16 : 13) : null),
    [locationMapQuery, hasValidCoordinatePair],
  );
  const locationMapLink = useMemo(
    () => (locationMapQuery ? googleMapsSearchUrl(locationMapQuery) : null),
    [locationMapQuery],
  );

  // Handles map coordinate select.
  function handleMapCoordinateSelect(coords: { lat: number; lng: number }) {
    setLatitude(formatCoordinate(coords.lat));
    setLongitude(formatCoordinate(coords.lng));
  }

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const visibleMedia = useMemo(() => reorderWithSortOrder(mediaItems.filter((item) => !item.removed)),[mediaItems],);
  const removedMediaCount = useMemo(() => mediaItems.filter((item) => item.removed).length,[mediaItems],);
  const canSubmit = useMemo(() => {return Boolean(title.trim()) && Boolean(price.trim()) && Boolean(agentId) && !loading;}, [title, price, agentId, loading]);

  const selectedPreview =
    visibleMedia.find((item) => item.client_id === activePreviewId) ||
    visibleMedia.find((item) => item.is_cover) ||
    visibleMedia[0] ||
    null;

  // Handles clear create draft.
  function clearCreateDraft() {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(PROPERTY_CREATE_DRAFT_KEY);
  }

  useEffect(() => {
    if (mode !== "create") return;

    try {
      const raw = window.localStorage.getItem(PROPERTY_CREATE_DRAFT_KEY);
      if (!raw) {
        setDraftReady(true);
        return;
      }

      const draft = JSON.parse(raw) as Partial<PropertyCreateDraft>;

      setTitle(typeof draft.title === "string" ? draft.title : "");
      setDescription(typeof draft.description === "string" ? draft.description : "");
      setOfferType(draft.offer_type === "SUSPENDED" ? "SUSPENDED" : "ACTIVE");
      setTransactionType(draft.transaction_type === "RENT" ? "RENT" : "SALE");
      setType(
        typeof draft.type === "string" && PROPERTY_TYPES.includes(draft.type as PropertyType)
          ? (draft.type as PropertyType)
          : "APARTMENT",
      );
      setPrice(typeof draft.price === "string" ? draft.price : "");
      setAddress(typeof draft.address === "string" ? draft.address : "");
      setStatus(
        typeof draft.status === "string" && PROPERTY_STATUSES.includes(draft.status as PropertyStatus)
          ? (draft.status as PropertyStatus)
          : "AVAILABLE",
      );
      setGouvernorats(
        typeof draft.gouvernorats === "string" &&
          GOUVERNORATES.includes(draft.gouvernorats as PropertyGouvernorate)
          ? (draft.gouvernorats as PropertyGouvernorate)
          : "",
      );
      setBathrooms(typeof draft.bathrooms === "string" ? draft.bathrooms : "");
      setNumberFloors(typeof draft.number_floors === "string" ? draft.number_floors : "");
      setSurface(typeof draft.surface === "string" ? draft.surface : "");
      setAgentId(typeof draft.agent_id === "string" ? draft.agent_id : "");
      setLatitude(typeof draft.latitude === "string" ? draft.latitude : "");
      setLongitude(typeof draft.longitude === "string" ? draft.longitude : "");
      setHasQuestionnaire(Boolean(draft.has_questionnaire));
      setQuestions(normalizeDraftQuestions(draft.questions));
      setMediaItems(normalizeDraftMediaItems(draft.media_items));
      setActivePreviewId(
        typeof draft.active_preview_id === "string" ? draft.active_preview_id : null,
      );
    } catch {
      window.localStorage.removeItem(PROPERTY_CREATE_DRAFT_KEY);
    } finally {
      setDraftReady(true);
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== "create" || !draftReady) return;

    const draft: PropertyCreateDraft = {
      title,
      description,
      offer_type: offerType,
      transaction_type: transactionType,
      type,
      price,
      address,
      status,
      gouvernorats,
      bathrooms,
      number_floors: numberFloors,
      surface,
      agent_id: agentId,
      latitude,
      longitude,
      has_questionnaire: hasQuestionnaire,
      questions,
      media_items: mediaItems.map((item) => ({
        client_id: item.client_id,
        kind: item.kind,
        area: item.area,
        room_label: item.room_label,
        is_cover: item.is_cover,
        removed: item.removed,
        sort_order: item.sort_order,
      })),
      active_preview_id: activePreviewId,
    };

    window.localStorage.setItem(PROPERTY_CREATE_DRAFT_KEY, JSON.stringify(draft));
  }, [
    mode,
    draftReady,
    title,
    description,
    offerType,
    transactionType,
    type,
    price,
    address,
    status,
    gouvernorats,
    bathrooms,
    numberFloors,
    surface,
    agentId,
    latitude,
    longitude,
    hasQuestionnaire,
    questions,
    mediaItems,
    activePreviewId,
  ]);

  useEffect(() => {
    if (!selectedPreview) {
      setActivePreviewId(null);
      return;
    }

    if (!visibleMedia.some((item) => item.client_id === activePreviewId)) {
      setActivePreviewId(selectedPreview.client_id);
    }
  }, [visibleMedia, activePreviewId, selectedPreview]);

  useEffect(() => {
    if (!activePreviewId) return;
    if (!mediaListRef.current) return;

    const selector = `[data-media-card-id="${escapeSelectorValue(activePreviewId)}"]`;
    const card = mediaListRef.current.querySelector<HTMLElement>(selector);
    if (!card) return;

    card.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }, [activePreviewId, visibleMedia]);

  useEffect(() => {
    mediaItemsRef.current = mediaItems;
  }, [mediaItems]);

  useEffect(() => {
    return () => {
      mediaItemsRef.current.forEach((item) => {
        if (item.file && item.preview_url?.startsWith("blob:")) {
          revokeBlobUrl(item.preview_url);
        }
      });
    };
  }, []);

  useEffect(() => {
    if (mode === "edit") {
      if (property?.questionnaire) {
        const q = property.questionnaire;

        setHasQuestionnaire(true);

        const mappedQuestions = q.questions.map((question) => ({
          id: question.id,
          text: question.text,
          type: question.type,
          is_required: question.is_required,
          order_index: question.order_index,
          options: (question.options || []).map((opt) => ({
            id: opt.id,
            text: opt.text,
            order_index: opt.order_index,
          })),
        }));

        setQuestions(mappedQuestions);
      } else {
        setHasQuestionnaire(false);
        setQuestions([]);
      }
    }
  }, [mode, property]);


  // Updates media.
  function updateMedia(clientId: string, updater: (current: FormMediaItem) => FormMediaItem) {
    setMediaItems((prev) => {
      const next = prev.map((item) => (item.client_id === clientId ? updater(item) : item));
      return reorderWithSortOrder(next);
    });
  }

  // Handles add media.
  function addMedia(kind: SupportedMediaKind = "IMAGE_2D") {
    const clientId = makeClientId();

    setMediaItems((prev) => {
      const newItem: FormMediaItem = {
        client_id: clientId,
        kind,
        area: "OTHER",
        room_label: "",
        is_cover: prev.filter((item) => !item.removed).length === 0,
        removed: false,
        sort_order: prev.length,
      };
      const next = [
        ...prev,
        newItem,
      ];
      return reorderWithSortOrder(ensureSingleCover(next));
    });

    setActivePreviewId(clientId);
  }

  // Handles toggle removed.
  function toggleRemoved(clientId: string) {
    setMediaItems((prev) => {
      const toggled = prev.map((item) => item.client_id === clientId ? { ...item, removed: !item.removed } : item);
      return reorderWithSortOrder(ensureSingleCover(toggled));
    });
  }

  // Handles set as cover.
  function setAsCover(clientId: string) {
    setMediaItems((prev) =>
      reorderWithSortOrder(
        prev.map((item) => ({
          ...item,
          is_cover: !item.removed && item.client_id === clientId,
        })),
      ),
    );
  }

  // Handles move item.
  function moveItem(clientId: string, direction: "up" | "down") {
    const currentVisible = mediaItems.filter((item) => !item.removed);
    const index = currentVisible.findIndex((item) => item.client_id === clientId);
    if (index < 0) return;

    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= currentVisible.length) return;

    const movedVisible = arrayMove(currentVisible, index, targetIndex);
    const removed = mediaItems.filter((item) => item.removed);
    const merged = reorderWithSortOrder([...movedVisible, ...removed]);

    setMediaItems(ensureSingleCover(merged));
  }

  // Handles on drag end.
  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const currentVisible = mediaItems.filter((item) => !item.removed);
    const oldIndex = currentVisible.findIndex((item) => item.client_id === String(active.id));
    const newIndex = currentVisible.findIndex((item) => item.client_id === String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;

    const movedVisible = arrayMove(currentVisible, oldIndex, newIndex);
    const removed = mediaItems.filter((item) => item.removed);
    const merged = reorderWithSortOrder([...movedVisible, ...removed]);

    setMediaItems(ensureSingleCover(merged));
  }

  // Handles file change.
  function handleFileChange(clientId: string, file?: File) {
    updateMedia(clientId, (current) => {
      revokeBlobUrl(current.preview_url);

      if (!file) {
        return {
          ...current,
          file: undefined,
          preview_url: current.existing_media ? resolveMediaUrl(current.existing_media) : null,
        };
      }

      return {
        ...current,
        file,
        preview_url: URL.createObjectURL(file),
      };
    });
  }

  // Handles on submit.
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit) return;

    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();

      formData.append("title", title.trim());
      formData.append("description", description.trim() || "");
      formData.append("offer_type", offerType);
      formData.append("transaction_type", transactionType);
      formData.append("type", type);
      formData.append("price", toNumberString(price));
      formData.append("address", address.trim() || "");
      formData.append("status", status);

      

      if (gouvernorats) formData.append("gouvernorats", gouvernorats);
      if (bathrooms.trim()) formData.append("bathrooms", toNumberString(bathrooms));
      if (numberFloors.trim()) formData.append("number_floors", toNumberString(numberFloors));
      if (surface.trim()) formData.append("surface", toNumberString(surface));

      formData.append("agent_id", agentId);

      if (hasAnyCoordinateInput && !hasValidCoordinatePair) {
        setError("Please enter valid latitude and longitude values (lat: -90 to 90, lng: -180 to 180).");
        setLoading(false);
        return;
      }

      if (hasValidCoordinatePair) {
        formData.append(
          "location_coords",
          JSON.stringify({
            lat: parsedLatitude,
            lng: parsedLongitude,
          }),
        );
      }

      const keptMedia = visibleMedia;
      const mediaPayload: Array<Record<string, unknown>> = [];
      let uploadIndex = 0;

      keptMedia.forEach((item, index) => {
        const payloadBase = {
          kind: item.kind,
          area: item.area || "OTHER",
          room_label: item.room_label.trim() || null,
          is_cover: Boolean(item.is_cover),
          sort_order: index,
        };

        if (item.persisted_id) {
          mediaPayload.push({
            id: item.persisted_id,
            ...payloadBase,
          });
          return;
        }

        if (item.file) {
          formData.append("files", item.file);
          mediaPayload.push({
            upload_index: uploadIndex,
            ...payloadBase,
          });
          uploadIndex += 1;
        }
      });

      formData.append("media_items", JSON.stringify(mediaPayload));

      const cleanedQuestions = buildCleanQuestionnaire();

      const questionnairePayload =
        hasQuestionnaire && cleanedQuestions.length > 0
          ? {
              max_questions: cleanedQuestions.length,
              questions: cleanedQuestions,
            }
          : null;

      formData.append("has_questionnaire", String(hasQuestionnaire));

      if (questionnairePayload) {
        formData.append("questionnaire", JSON.stringify(questionnairePayload));
      }

      if (hasQuestionnaire) {
        const cleaned = buildCleanQuestionnaire();

        if (cleaned.length === 0) {
          setError("Please add at least one valid question.");
          setLoading(false);
          return;
        }
      }
      await apiFetchClient(mode === "create" ? "/properties" : `/properties/${property?.id}`, {
        method: mode === "create" ? "POST" : "PUT",
        body: formData,
      });

      if (mode === "create") {
        clearCreateDraft();
      }

      router.push("/dashboard/properties");
      router.refresh();
    } 
    catch (err) {
      const display = toDisplayError(err, "We could not save the property right now. Please review and try again.", {
        context: "PropertyForm.onSubmit",
      });
      setError(display.message);
    } 
    finally {
      setLoading(false);
    }
  }

//helpers for questionnaire
function makeId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `q_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

// Handles add question.
function addQuestion() {
  setQuestions((prev) => [
    ...prev,
    {
      id: makeId(),
      text: "",
      type: "TEXT",
      is_required: false,
      order_index: prev.length,
      options: [],
    },
  ]);
}

// Updates question.
function updateQuestion(id: string, updates: Partial<FormQuestion>) {
  setQuestions((prev) =>
    prev.map((q) => (q.id === id ? { ...q, ...updates } : q))
  );
}

// Handles remove question.
function removeQuestion(id: string) {
  setQuestions((prev) =>
    prev.filter((q) => q.id !== id).map((q, i) => ({ ...q, order_index: i }))
  );
}

// Handles add option.
function addOption(questionId: string) {
  setQuestions((prev) =>
    prev.map((q) =>
      q.id === questionId
        ? {
            ...q,
            options: [
              ...q.options,
              { id: makeId(), text: "", order_index: q.options.length },
            ],
          }
        : q
    )
  );
}

// Updates option.
function updateOption(questionId: string, optionId: string, text: string) {
  setQuestions((prev) =>
    prev.map((q) =>
      q.id === questionId
        ? {
            ...q,
            options: q.options.map((o) =>
              o.id === optionId ? { ...o, text } : o
            ),
          }
        : q
    )
  );
}

// Handles remove option.
function removeOption(questionId: string, optionId: string) {
  setQuestions((prev) =>
    prev.map((q) =>
      q.id === questionId
        ? {
            ...q,
            options: q.options
              .filter((o) => o.id !== optionId)
              .map((o, i) => ({ ...o, order_index: i })),
          }
        : q
    )
  );
}

// Builds clean questionnaire.
function buildCleanQuestionnaire() {
  const cleanedQuestions = questions
    .map((q) => ({
      ...q,
      text: q.text.trim(),
      options: q.options.map((o) => ({
        ...o,
        text: o.text.trim(),
      })),
    }))
    .filter((q) => q.text.length > 0);

  const finalQuestions = cleanedQuestions.map((q) => {
    const base = {
      id: q.id,
      text: q.text,
      type: q.type,
      is_required: q.is_required,
      order_index: q.order_index,
    };

    if (q.type === "SINGLE_CHOICE" || q.type === "MULTIPLE_CHOICE") {
      return {
        ...base,
        options: q.options
          .filter((o) => o.text.length > 0)
          .map((o, i) => ({
            id: o.id,
            text: o.text,
            order_index: i,
          })),
      };
    }

    return {
      ...base,
      options: [],
    };
  });

  return finalQuestions;
}

return (
  <form onSubmit={onSubmit} className="w-full max-w-none space-y-8">
    {/* <header className="space-y-2 border-b border-gray-200 pb-5">
      <h2 className="text-2xl font-semibold tracking-tight text-gray-900">
        {mode === "create" ? "New property" : "Update property"}
      </h2>
      <p className="max-w-3xl text-sm leading-6 text-gray-500">
        Manage listing details, location, and media in a cleaner workspace. Media is easier to preview,
        reorder, and maintain without the heavy nested-card layout.
      </p>
    </header> */}

    <section className="grid gap-4 md:grid-cols-2">
      <InputField label="Title" value={title} onChange={setTitle} required />
      <InputField label="Price" type="number" value={price} onChange={setPrice} required />
    </section>

    <section>
      <InputField label="Description" type="textarea" value={description} onChange={setDescription} />
    </section>

    <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <SelectField label="Offer Type" value={offerType} onChange={setOfferType} options={OFFER_TYPES} />
      <SelectField
        label="Transaction Type"
        value={transactionType}
        onChange={setTransactionType}
        options={TRANSACTION_TYPES}
      />
      <SelectField label="Property Type" value={type} onChange={setType} options={PROPERTY_TYPES} />
      <SelectField label="Status" value={status} onChange={setStatus} options={PROPERTY_STATUSES} />

      <label className="grid gap-2 text-sm">
        <span className="font-medium text-gray-700">Gouvernorate</span>
        <select
          className="h-11 rounded-xl border border-gray-300 bg-white px-3 outline-none transition focus:border-brand"
          value={gouvernorats}
          onChange={(e) => setGouvernorats(e.target.value as PropertyGouvernorate | "")}
        >
          <option value="">Select gouvernorate</option>
          {GOUVERNORATES.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </label>

      <label className="grid gap-2 text-sm">
        <span className="font-medium text-gray-700">Assigned Agent</span>
        <select
          className="h-11 rounded-xl border border-gray-300 bg-white px-3 outline-none transition focus:border-brand"
          value={agentId}
          onChange={(e) => setAgentId(e.target.value)}
        >
          <option value="">Select an agent</option>
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.first_name} {a.last_name}
            </option>
          ))}
        </select>
      </label>
    </section>

    <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <InputField label="Address" value={address} onChange={setAddress} />
      <InputField label="Bathrooms" type="number" value={bathrooms} onChange={setBathrooms} />
      <InputField label="Number of Floors" type="number" value={numberFloors} onChange={setNumberFloors} />
      <InputField label="Surface" type="number" value={surface} onChange={setSurface} />
    </section>

    <section className="rounded-2xl border border-gray-200 bg-gray-50 px-5 py-4">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-gray-900">Location Coordinates</h3>
        <p className="mt-1 text-xs leading-5 text-gray-500">
          Add coordinates directly and verify the spot on the map preview below.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-2 text-sm">
          <span className="font-medium text-gray-700">Latitude</span>
          <input
            type="number"
            step="any"
            min={-90}
            max={90}
            value={latitude}
            onChange={(e) => setLatitude(normalizeLatLng(e.target.value))}
            placeholder="36.8065"
            className="h-11 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-brand"
          />
        </label>

        <label className="grid gap-2 text-sm">
          <span className="font-medium text-gray-700">Longitude</span>
          <input
            type="number"
            step="any"
            min={-180}
            max={180}
            value={longitude}
            onChange={(e) => setLongitude(normalizeLatLng(e.target.value))}
            placeholder="10.1815"
            className="h-11 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-brand"
          />
        </label>
      </div>

      {hasAnyCoordinateInput && !hasValidCoordinatePair ? (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
          Enter both latitude and longitude with valid ranges to save coordinates.
        </div>
      ) : null}

      <div className="mt-4 overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="flex items-center justify-between border-b border-gray-200 px-3 py-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-600">Pick on map</span>
          <span className="text-[11px] text-gray-500">Click map or drag marker to set coordinates</span>
        </div>
        <div className="aspect-[16/8] w-full bg-gray-100">
          <LocationPickerMap
            latitude={parsedLatitude}
            longitude={parsedLongitude}
            onSelect={handleMapCoordinateSelect}
          />
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-gray-200 bg-white">
        {locationMapEmbed ? (
          <>
            <div className="aspect-[16/8] w-full bg-gray-100">
              <iframe
                title="Property location preview"
                src={locationMapEmbed}
                className="h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
            {locationMapLink ? (
              <div className="border-t border-gray-200 p-3">
                <a
                  href={locationMapLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-gray-300 bg-white px-3 text-xs font-semibold text-gray-700 transition hover:border-gray-400 hover:bg-gray-50"
                >
                  Open larger map
                </a>
              </div>
            ) : null}
          </>
        ) : (
          <div className="px-4 py-6 text-sm text-gray-500">
            Add title, address, or valid coordinates to preview the map.
          </div>
        )}
      </div>
    </section>

    <section className="space-y-5">
      <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 space-y-1">
          <h3 className="text-lg font-semibold text-gray-900">Property Media</h3>
          <p className="text-sm text-gray-500">
            One main preview, a lighter management list, and cleaner controls for upload and ordering.
          </p>
          {mode === "create" ? (
            <p className="text-xs text-amber-700">
              Drafts save media settings, but selected files are not stored. Re-select files after refresh.
            </p>
          ) : null}
        </div>

        <div className="flex w-full min-w-0 flex-wrap items-stretch gap-2 lg:w-auto lg:justify-end">
          <button
            type="button"
            onClick={() => addMedia("IMAGE_2D")}
            className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 transition hover:border-brand hover:text-brand sm:w-auto sm:flex-none"
          >
            + Add photo
          </button>
          <button
            type="button"
            onClick={() => addMedia("IMAGE_360")}
            className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 transition hover:border-brand hover:text-brand sm:w-auto sm:flex-none"
          >
            + Add 360
          </button>
          <button
            type="button"
            onClick={() => addMedia("FLOOR_PLAN")}
            className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 transition hover:border-brand hover:text-brand sm:w-auto sm:flex-none"
          >
            + Add floor plan
          </button>
          <button
            type="button"
            onClick={() => addMedia("IMAGE_3D")}
            className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 transition hover:border-brand hover:text-brand sm:w-auto sm:flex-none"
          >
            + Add 3D model
          </button>
          <button
            type="button"
            onClick={() => addMedia("VIDEO")}
            className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 transition hover:border-brand hover:text-brand sm:w-auto sm:flex-none"
          >
            + Add video
          </button>
        </div>
      </div>

      {removedMediaCount > 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {removedMediaCount} media item{removedMediaCount > 1 ? "s are" : " is"} marked for removal. They will only be deleted after you save.
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.95fr)]">
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
          <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-gray-900">Preview</div>
              <div className="text-xs text-gray-500">
                {selectedPreview
                  ? selectedPreview.room_label || getAreaLabel(selectedPreview.area) || getKindLabel(selectedPreview.kind)
                  : "No media selected"}
              </div>
            </div>

            {selectedPreview ? (
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${getKindBadgeClasses(
                    selectedPreview.kind,
                  )}`}
                >
                  {getKindLabel(selectedPreview.kind)}
                </span>
                {selectedPreview.is_cover ? (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                    Cover
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="relative aspect-[16/10] bg-gray-100">
            {selectedPreview ? (
              <div className="absolute inset-0 overflow-hidden">
                <MediaPreview
                  kind={selectedPreview.kind}
                  src={selectedPreview.preview_url || null}
                  alt={selectedPreview.room_label || selectedPreview.kind}
                  className="h-full w-full"
                />
              </div>
            ) : (
              <div className="flex h-full w-full items-center justify-center text-sm text-gray-400">
                No preview selected
              </div>
            )}
          </div>
        </div>

        <div className="space-y-3">
          {visibleMedia.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 px-4 py-10 text-center text-sm text-gray-500">
              No media added yet.
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
              <div className="border-b border-gray-200 px-4 py-3">
                <div className="text-sm font-semibold text-gray-900">Media List</div>
                <div className="text-xs text-gray-500">
                  Reorder with drag, then edit metadata in each card.
                </div>
              </div>
              <div ref={mediaListRef} className="max-h-[72vh] overflow-y-auto p-3">
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                  <SortableContext
                    items={visibleMedia.map((item) => item.client_id)}
                    strategy={rectSortingStrategy}
                  >
                    <div className="grid grid-cols-1 gap-3">
                      {visibleMedia.map((item, index) => (
                        <SortableMediaCard
                          key={item.client_id}
                          item={item}
                          index={index}
                          total={visibleMedia.length}
                          isActive={selectedPreview?.client_id === item.client_id}
                          onSelect={() => setActivePreviewId(item.client_id)}
                          onFileChange={handleFileChange}
                          onUpdate={(updates) =>
                            updateMedia(item.client_id, (current) => ({ ...current, ...updates }))
                          }
                          onMarkCover={() => setAsCover(item.client_id)}
                          onToggleRemoved={() => toggleRemoved(item.client_id)}
                          onMoveUp={() => moveItem(item.client_id, "up")}
                          onMoveDown={() => moveItem(item.client_id, "down")}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              </div>
            </div>
          )}

          {mediaItems.some((item) => item.removed) ? (
            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
              <div className="mb-3 text-sm font-semibold text-gray-900">Staged removals</div>
              <div className="space-y-2">
                {mediaItems
                  .filter((item) => item.removed)
                  .map((item) => (
                    <div
                      key={item.client_id}
                      className="flex items-center justify-between rounded-xl border border-gray-200 bg-white px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-gray-800">
                          {item.room_label || getKindLabel(item.kind)}
                        </div>
                        <div className="text-xs text-gray-500">{getAreaLabel(item.area)}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleRemoved(item.client_id)}
                        className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:border-brand hover:text-brand"
                      >
                        Restore
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
            {/* start questionnaire */}
        <div className="border rounded-xl p-4 mt-6">
  <div className="flex items-center justify-between mb-4">
    <h3 className="text-lg font-semibold">Questionnaire</h3>

    <label className="flex items-center gap-2">
      <input
        type="checkbox"
        checked={hasQuestionnaire}
        onChange={(e) => {
        const enabled = e.target.checked;
        setHasQuestionnaire(enabled);

        if (!enabled) {
          setQuestions([]);
        }
      }}
      />
      Enable
    </label>
  </div>

  {hasQuestionnaire && (
    <div className="space-y-4">
      {questions.map((q) => (
        <div key={q.id} className="border rounded-lg p-4 space-y-3">
          <input
            type="text"
            placeholder="Question text"
            value={q.text}
            onChange={(e) =>
              updateQuestion(q.id, { text: e.target.value })
            }
            className="w-full border px-3 py-2 rounded"
          />

          <select
            value={q.type}
            onChange={(e) =>
              updateQuestion(q.id, {
                type: e.target.value as QuestionType,
                options: [],
              })
            }
            className="border px-3 py-2 rounded"
          >
            <option value="TEXT">Text</option>
            <option value="TEXTAREA">Textarea</option>
            <option value="SINGLE_CHOICE">Single Choice</option>
            <option value="MULTIPLE_CHOICE">Multiple Choice</option>
          </select>

          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={q.is_required}
              onChange={(e) =>
                updateQuestion(q.id, { is_required: e.target.checked })
              }
            />
            Required
          </label>

          {(q.type === "SINGLE_CHOICE" || q.type === "MULTIPLE_CHOICE") && (
            <div className="space-y-2">
              {q.options.map((opt) => (
                <div key={opt.id} className="flex gap-2">
                  <input
                    value={opt.text}
                    onChange={(e) =>
                      updateOption(q.id, opt.id, e.target.value)
                    }
                    placeholder="Option"
                    className="border px-2 py-1 flex-1 rounded"
                  />
                  <button
                    type="button"
                    onClick={() => removeOption(q.id, opt.id)}
                  >
                    ❌
                  </button>
                </div>
              ))}

              <button type="button" onClick={() => addOption(q.id)}>
                + Add option
              </button>
            </div>
          )}

          <button type="button" onClick={() => removeQuestion(q.id)}>
            Remove question
          </button>
        </div>
      ))}

      <button type="button" onClick={addQuestion}>
        + Add Question
      </button>
    </div>
  )}
</div>
        {/* end questionnaire */}

    {error ? (
      <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        {error}
      </div>
    ) : null}

    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-5">
      {mode === "create" ? (
        <button
          type="button"
          onClick={clearCreateDraft}
          className="inline-flex h-10 items-center justify-center rounded-xl border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
        >
          Clear draft
        </button>
      ) : (
        <span />
      )}

      <button
        type="submit"
        disabled={!canSubmit}
        className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Saving..." : mode === "create" ? "Create Property" : "Save Changes"}
      </button>
    </div>
  </form>
);
}

// Renders the sortable media card component.
function SortableMediaCard({
  item,
  index,
  total,
  isActive,
  onSelect,
  onFileChange,
  onUpdate,
  onMarkCover,
  onToggleRemoved,
  onMoveUp,
  onMoveDown,
}: {
  item: FormMediaItem;
  index: number;
  total: number;
  isActive: boolean;
  onSelect: () => void;
  onFileChange: (clientId: string, file?: File) => void;
  onUpdate: (updates: Partial<FormMediaItem>) => void;
  onMarkCover: () => void;
  onToggleRemoved: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.client_id });

  const style = {
    transform: DndCss.Transform.toString(transform),
    transition,
  };

  const previewSrc = item.preview_url || null;

  return (
    <div
      ref={setNodeRef}
      data-media-card-id={item.client_id}
      style={style}
      className={`min-w-0 overflow-hidden rounded-2xl border bg-white p-4 shadow-sm transition ${
        isActive ? "border-brand ring-2 ring-brand/15" : "border-gray-200"
      } ${isDragging ? "opacity-80 shadow-lg" : ""}`}
    >
      <button
        type="button"
        onClick={onSelect}
        className="mb-3 block w-full overflow-hidden rounded-2xl border border-gray-200 bg-gray-100 text-left"
      >
        <div className="aspect-video">
          <ThumbnailPreview
            kind={item.kind}
            src={previewSrc}
            alt={item.room_label || getKindLabel(item.kind)}
          />
        </div>
      </button>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getKindBadgeClasses(item.kind)}`}>
            {getKindLabel(item.kind)}
          </span>
          {item.is_cover ? (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
              Cover
            </span>
          ) : null}
          {item.persisted_id ? (
            <span className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-medium text-gray-600">
              Existing
            </span>
          ) : (
            <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700">
              New
            </span>
          )}
        </div>

        <button
          type="button"
          {...attributes}
          {...listeners}
          className="shrink-0 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-600 cursor-grab active:cursor-grabbing"
          title="Drag to reorder"
        >
          Drag
        </button>
      </div>

      <div className="space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="font-medium text-gray-700">Media Type</span>
            <select
              value={item.kind}
              onChange={(e) => onUpdate({ kind: e.target.value as SupportedMediaKind })}
              className="h-10 w-full min-w-0 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-brand"
            >
              <option value="IMAGE_2D">Image 2D</option>
              <option value="IMAGE_360">Image 360</option>
              <option value="FLOOR_PLAN">Floor Plan</option>
              <option value="IMAGE_3D">3D Model</option>
              <option value="VIDEO">Video</option>
            </select>
          </label>
            
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="font-medium text-gray-700">Area</span>
            <select
              value={item.area}
              onChange={(e) => onUpdate({ area: e.target.value as PropertyMediaArea })}
              className="h-10 w-full min-w-0 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-brand"
            >
              {PROPERTY_MEDIA_AREAS.map((areaValue) => (
                <option key={areaValue} value={areaValue}>
                  {getAreaLabel(areaValue)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <InputField
          label="Room Label"
          value={item.room_label}
          onChange={(value) => onUpdate({ room_label: value })}
          placeholder="Living room, exterior, entrance..."
        />

        <label className="grid gap-2 text-sm">
          <span className="font-medium text-gray-700">File</span>
          <input
            type="file"
            accept={getAcceptForKind(item.kind)}
            onChange={(e) => onFileChange(item.client_id, e.target.files?.[0])}
            className="block w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-gray-200"
          />
          <span className="text-xs text-gray-500">
            {item.file
              ? `Selected: ${item.file.name}`
              : item.persisted_id
              ? "Leave empty to keep the current file."
              : item.kind === "IMAGE_3D"
              ? "GLB, GLTF, and OBJ are supported. GLB is still the most reliable format."
              : item.kind === "VIDEO"
              ? "Prefer MP4 or WebM for the broadest browser support."
              : "Choose a file for this media item."}
          </span>
        </label>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={onMarkCover}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
              item.is_cover
                ? "bg-amber-100 text-amber-800"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            {item.is_cover ? "Cover media" : "Set as cover"}
          </button>

          <button
            type="button"
            onClick={onMoveUp}
            disabled={index === 0}
            className="rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-200 disabled:opacity-50"
          >
            Move up
          </button>

          <button
            type="button"
            onClick={onMoveDown}
            disabled={index === total - 1}
            className="rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-200 disabled:opacity-50"
          >
            Move down
          </button>

          <button
            type="button"
            onClick={onToggleRemoved}
            className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
          >
            Mark for removal
          </button>
        </div>
      </div>
    </div>
  );
}

function SelectField<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: readonly T[];
}) {
  return (
    <label className="grid min-w-0 gap-2 text-sm">
      <span className="font-medium text-gray-700">{label}</span>
      <select
        className="h-11 w-full min-w-0 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-brand"
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

// Renders the input field component.
function InputField({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="grid min-w-0 gap-2 text-sm">
      <span className="font-medium text-gray-700">{label}</span>
      {type === "textarea" ? (
        <textarea
          className="w-full min-w-0 rounded-xl border border-gray-300 px-3 py-2 outline-none transition focus:border-brand"
          rows={4}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
        />
      ) : (
        <input
          type={type}
          className="h-11 w-full min-w-0 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-brand"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
          placeholder={placeholder}
        />
      )}
    </label>
  );
}

