
// Parses media items input.
function parseMediaItemsInput(value) {
  if (value === undefined || value === null || value === '') return [];
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') return JSON.parse(value);
  return [];
}

// Normalizes boolean.
function normalizeBoolean(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    return ['true', '1', 'yes', 'on'].includes(value.toLowerCase());
  }
  return Boolean(value);
}

// Normalizes integer.
function normalizeInteger(value) {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
}

// Normalizes sort order.
function normalizeSortOrder(value, fallback) {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : fallback;
}

// Normalizes media meta.
function normalizeMediaMeta(item = {}, index = 0) {
  return {
    id: item.id || null,
    upload_index:
      item.upload_index === undefined || item.upload_index === null || item.upload_index === ''
        ? null
        : Number(item.upload_index),
    kind: item.kind || 'IMAGE_2D',
    area: item.area || 'OTHER',
    room_label: item.room_label || null,
    floor_number: normalizeInteger(item.floor_number),
    sort_order: normalizeSortOrder(item.sort_order, index),
    is_cover: normalizeBoolean(item.is_cover),
  };
}

// Ensures single cover.
function ensureSingleCover(items) {
  const coverItems = items.filter((item) => item.is_cover);

  if (items.length === 0) return items;

  if (coverItems.length === 0) {
    items[0].is_cover = true;
    return items;
  }

  if (coverItems.length === 1) {
    return items;
  }

  let foundFirst = false;
  for (const item of items) {
    if (item.is_cover && !foundFirst) {
      foundFirst = true;
      continue;
    }
    if (item.is_cover) item.is_cover = false;
  }

  return items;
}

// Builds create media rows.
function buildCreateMediaRows({ mediaItems = [], uploadedMedia = [] }) {
  const explicit = parseMediaItemsInput(mediaItems);

  if (uploadedMedia.length === 0 && explicit.length > 0) {
    // Only useful later for cloud/manual-url workflows, but schema requires storage_key + url.
    // For now create is expected to use real uploads.
    return explicit.map((item, index) => {
      const meta = normalizeMediaMeta(item, index);
      return {
        storage_key: item.storage_key,
        url: item.url,
        mime_type: item.mime_type || null,
        file_size: item.file_size ?? null,
        kind: meta.kind,
        area: meta.area,
        room_label: meta.room_label,
        floor_number: meta.floor_number,
        sort_order: meta.sort_order,
        is_cover: meta.is_cover,
      };
    });
  }

  const rows = uploadedMedia.map((file, index) => {
    const meta = normalizeMediaMeta(explicit[index] || {}, index);

    return {
      storage_key: file.storage_key,
      url: file.url,
      mime_type: file.mime_type || null,
      file_size: file.file_size ?? null,
      kind: meta.kind,
      area: meta.area,
      room_label: meta.room_label,
      floor_number: meta.floor_number,
      sort_order: meta.sort_order,
      is_cover: meta.is_cover,
    };
  });

  ensureSingleCover(rows);
  return rows;
}

// Builds update media rows.
function buildUpdateMediaRows({
  existingMedia = [],
  mediaItems = [],
  uploadedMedia = [],
}) {
  const explicit = parseMediaItemsInput(mediaItems);
  const existingMap = new Map(existingMedia.map((item) => [item.id, item]));
  const uploadedMap = new Map(uploadedMedia.map((item, index) => [index, item]));

  const rows = explicit.map((rawItem, index) => {
    const item = normalizeMediaMeta(rawItem, index);

    if (item.id) {
      const existing = existingMap.get(item.id);
      if (!existing) {
        const error = new Error(`Unknown existing media id: ${item.id}`);
        error.statusCode = 400;
        throw error;
      }

      return {
        id: existing.id,
        storage_key: existing.storage_key,
        url: existing.url,
        mime_type: existing.mime_type || null,
        file_size: existing.file_size ?? null,
        kind: item.kind,
        area: item.area,
        room_label: item.room_label,
        floor_number: item.floor_number,
        sort_order: item.sort_order,
        is_cover: item.is_cover,
      };
    }

    if (item.upload_index === null || Number.isNaN(item.upload_index)) {
      const error = new Error('Each new media item must include upload_index');
      error.statusCode = 400;
      throw error;
    }

    const uploaded = uploadedMap.get(item.upload_index);
    if (!uploaded) {
      const error = new Error(`No uploaded file matches upload_index ${item.upload_index}`);
      error.statusCode = 400;
      throw error;
    }

    return {
      id: null,
      storage_key: uploaded.storage_key,
      url: uploaded.url,
      mime_type: uploaded.mime_type || null,
      file_size: uploaded.file_size ?? null,
      kind: item.kind,
      area: item.area,
      room_label: item.room_label,
      floor_number: item.floor_number,
      sort_order: item.sort_order,
      is_cover: item.is_cover,
    };
  });

  ensureSingleCover(rows);
  return rows;
}

module.exports = {
  parseMediaItemsInput,
  ensureSingleCover,
  buildCreateMediaRows,
  buildUpdateMediaRows,
};

//old broken code
/*
function parseMediaItemsInput(value) {
  if (value === undefined || value === null || value === '') return [];
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') return JSON.parse(value);
  return [];
}

// Normalizes media items.
function normalizeMediaItems({ uploaded = [], explicit = [] }) {
  if (uploaded.length > 0) {
    return uploaded.map((file, index) => {
      const meta = explicit[index] || {};
      return {
        storage_key: file.storage_key,
        url: file.url,
        mime_type: file.mime_type,
        file_size: file.file_size,
        kind: meta.kind || 'IMAGE_2D',
        area: meta.area || 'OTHER',
        room_label: meta.room_label || null,
        floor_number: meta.floor_number ?? null,
        sort_order: meta.sort_order ?? index,
        is_cover: Boolean(meta.is_cover),
      };
    });
  }

  return explicit.map((item, index) => ({
    storage_key: item.storage_key,
    url: item.url,
    mime_type: item.mime_type || null,
    file_size: item.file_size ?? null,
    kind: item.kind || 'IMAGE_2D',
    area: item.area || 'OTHER',
    room_label: item.room_label || null,
    floor_number: item.floor_number ?? null,
    sort_order: item.sort_order ?? index,
    is_cover: Boolean(item.is_cover),
  }));
}

// Ensures single cover.
function ensureSingleCover(items) {
  const coverItems = items.filter((item) => item.is_cover);
  if (coverItems.length <= 1) {
    if (coverItems.length === 0 && items.length > 0) {
      items[0].is_cover = true;
    }
    return items;
  }

  let first = true;
  for (const item of items) {
    if (item.is_cover && first) {
      first = false;
    } else {
      item.is_cover = false;
    }
  }
  return items;
}

module.exports = {
  parseMediaItemsInput,
  normalizeMediaItems,
  ensureSingleCover,
};
*/
