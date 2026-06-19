import type { Property, PropertyMedia } from "@/lib/models";

type StorageProvider = "local" | "cloud";

// Returns storage provider.
function getStorageProvider(): StorageProvider {
  const raw =
    process.env.NEXT_PUBLIC_STORAGE_PROVIDER?.trim().toLowerCase() ||
    process.env.NEXT_PUBLIC_PROPERTY_MEDIA_STORAGE?.trim().toLowerCase();

  return raw === "cloud" ? "cloud" : "local";
}

const LOCAL_MEDIA_PUBLIC_ROOT = "/uploads/properties";

// Checks whether a path points to local property media.
function isLocalPropertyMediaPath(pathname: string) {
  return (
    pathname.startsWith("/uploads/properties/") ||
    pathname.startsWith("/assets/uploads/properties/")
  );
}

// Builds a frontend-relative local media path.
function buildRelativeLocalMediaPath(value: string) {
  const cleaned = cleanStorageKey(value);
  return cleaned ? `${LOCAL_MEDIA_PUBLIC_ROOT}/${cleaned}` : null;
}

// Handles clean storage key.
function cleanStorageKey(storageKey: string) {
  return String(storageKey || "")
    .trim()
    .replace(/^\/+/, "")
    .replace(/^uploads\/properties\//, "")
    .replace(/^assets\/uploads\/properties\//, "")
    .replace(/^properties\//, "");
}

// Handles is http url.
function isHttpUrl(value: string) {
  return value.startsWith("http://") || value.startsWith("https://");
}

// Resolves local public url.
function resolveLocalPublicUrl(url: string) {
  const cleaned = String(url || "").trim();
  if (!cleaned) return null;

  if (isHttpUrl(cleaned)) {
    try {
      const parsed = new URL(cleaned);
      if (isLocalPropertyMediaPath(parsed.pathname)) {
        return buildRelativeLocalMediaPath(parsed.pathname);
      }
      return cleaned;
    } catch {
      return cleaned;
    }
  }

  if (cleaned.startsWith("/uploads/properties/")) {
    return buildRelativeLocalMediaPath(cleaned);
  }

  if (cleaned.startsWith("uploads/properties/")) {
    return buildRelativeLocalMediaPath(cleaned);
  }

  if (cleaned.startsWith("/assets/uploads/properties/")) {
    return buildRelativeLocalMediaPath(cleaned);
  }

  if (cleaned.startsWith("assets/uploads/properties/")) {
    return buildRelativeLocalMediaPath(cleaned);
  }

  return buildRelativeLocalMediaPath(cleaned);
}

// Resolves local storage key url.
function resolveLocalStorageKeyUrl(storageKey: string) {
  const cleaned = cleanStorageKey(storageKey);
  if (!cleaned) return null;

  return `${LOCAL_MEDIA_PUBLIC_ROOT}/${cleaned}`;
}

// Resolves cloud url.
function resolveCloudUrl(url: string) {
  const cleaned = String(url || "").trim();
  if (!cleaned) return null;

  if (isHttpUrl(cleaned)) return cleaned;

  return cleaned.startsWith("/") ? cleaned : `/${cleaned}`;
}

// Resolves media url.
export function resolveMediaUrl(media: PropertyMedia): string | null {
  const provider = getStorageProvider();

  if (provider === "cloud") {
    if (media.url) return resolveCloudUrl(media.url);
    return null;
  }

  // For local storage, prefer the backend-provided public URL when available.
  // This supports real uploads and seeded/external rows better than always
  // forcing storage_key first.
  if (media.url) {
    const fromUrl = resolveLocalPublicUrl(media.url);
    if (fromUrl) return fromUrl;
  }

  if (media.storage_key) {
    const fromStorageKey = resolveLocalStorageKeyUrl(media.storage_key);
    if (fromStorageKey) return fromStorageKey;
  }

  return null;
}

// Handles fallback images for property.
function fallbackImagesForProperty(property: Property) {
  const indexSeed = property.id ? property.id.length : property.title?.length || 0;

  const placeholders = [
    "/images/hestia/hero-hestia-home.jpg",
    "/images/hestia/lifestyle-hestia-home.jpg",
    "/images/property-placeholder.svg",
  ];

  const first = placeholders[indexSeed % placeholders.length];
  const second = placeholders[(indexSeed + 1) % placeholders.length];

  return [first, second];
}

// Returns valid media.
function getValidMedia(property: Property): PropertyMedia[] {
  if (!Array.isArray(property.media_items)) return [];

  return property.media_items.filter(
    (item): item is PropertyMedia => Boolean(item && (item.url || item.storage_key))
  );
}

// Handles sort media.
function sortMedia(media: PropertyMedia[]) {
  return [...media].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}

function isImageRenderableMediaKind(kind?: PropertyMedia["kind"]) {
  return kind === "IMAGE_2D" || kind === "IMAGE_360" || kind === "FLOOR_PLAN";
}

// Returns property images.
export function getPropertyImages(property: Property): string[] {
  const media = sortMedia(getValidMedia(property)).filter((item) => isImageRenderableMediaKind(item.kind));

  const urls = media
    .map((item) => resolveMediaUrl(item))
    .filter((url): url is string => Boolean(url));

  return urls.length > 0 ? urls : fallbackImagesForProperty(property);
}

// Returns property cover image.
export function getPropertyCoverImage(property: Property): string {
  const media = sortMedia(getValidMedia(property));
  const imageFriendlyMedia = media.filter((item) => isImageRenderableMediaKind(item.kind));
  const cover =
    imageFriendlyMedia.find((item) => item.is_cover) ||
    imageFriendlyMedia[0] ||
    null;

  if (cover) {
    const src = resolveMediaUrl(cover);
    if (src) return src;
  }

  return fallbackImagesForProperty(property)[0];
}

// import type { Property, PropertyMedia } from "@/lib/models";

// function getBackendOrigin() {
//   const base = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL;
//   if (!base) return "";
//   try {
//     const u = new URL(base);
//     return `${u.protocol}//${u.host}`;
//   } catch {
//     return "";
//   }
// }

// export function resolveMediaUrl(media: PropertyMedia): string | null {
//   const provider = process.env.NEXT_PUBLIC_STORAGE_PROVIDER;

//   if (provider === "cloud") {
//     if (!media.url) return null;
//     if (media.url.startsWith("/")) {
//       const origin = getBackendOrigin();
//       return origin ? `${origin}${media.url}` : media.url;
//     }
//     return media.url;
//   }

//   if (provider === "local") {
//     const base = process.env.NEXT_PUBLIC_STORAGE_BASE_URL;
//     if (!media.storage_key || !base) return null;
//     return `${base}/${media.storage_key}`;
//   }

//   if (media.url) return media.url;

//   if (media.storage_key) {
//     const base = process.env.NEXT_PUBLIC_STORAGE_BASE_URL;
//     if (base) return `${base}/${media.storage_key}`;
//   }

//   return null;
// }

// function fallbackImagesForProperty(property: Property) {
//   const indexSeed = property.id ? property.id.length : property.title?.length || 0;
//   const placeholders = [
//     "/images/hestia/hero-hestia-home.png",
//     "/images/hestia/lifestyle-hestia-home.png",
//     "/images/property-placeholder.svg",
//   ];

//   const first = placeholders[indexSeed % placeholders.length];
//   const second = placeholders[(indexSeed + 1) % placeholders.length];
//   return [first, second];
// }

// function getValidMedia(property: Property): PropertyMedia[] {
//   if (!Array.isArray(property.media_items)) return [];
//   return property.media_items.filter((item): item is PropertyMedia => Boolean(item && (item.url || item.storage_key)));
// }

// function sortMedia(media: PropertyMedia[]) {
//   return [...media].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
// }

// export function getPropertyImages(property: Property): string[] {
//   const media = sortMedia(getValidMedia(property));
//   const urls = media.map((item) => resolveMediaUrl(item)).filter((url): url is string => Boolean(url));
//   return urls.length > 0 ? urls : fallbackImagesForProperty(property);
// }

// export function getPropertyCoverImage(property: Property): string {
//   const media = getValidMedia(property);
//   const cover = media.find((item) => item.is_cover) || sortMedia(media)[0];

//   if (cover) {
//     const src = resolveMediaUrl(cover);
//     if (src) return src;
//   }

//   return fallbackImagesForProperty(property)[0];
// }
