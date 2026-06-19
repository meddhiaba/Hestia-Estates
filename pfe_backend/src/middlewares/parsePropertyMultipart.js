// Parses json field.
function parseJsonField(value, fieldName) {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') return value;

  try {
    return JSON.parse(value);
  } catch (error) {
    error.statusCode = 400;
    error.message = `Invalid JSON in field "${fieldName}"`;
    throw error;
  }
}

// Parses property multipart.
function parsePropertyMultipart(req, res, next) {
  try {
    const contentType = req.headers['content-type'] || '';

    if (!contentType.includes('multipart/form-data')) {
      return next();
    }

    if (!req.body || typeof req.body !== 'object') {
      return next();
    }

    if (req.body.features !== undefined) {
      req.body.features = parseJsonField(req.body.features, 'features');
    }

    if (req.body.location_coords !== undefined) {
      req.body.location_coords = parseJsonField(req.body.location_coords, 'location_coords');
    }

    if (req.body.media_items !== undefined) {
      req.body.media_items = parseJsonField(req.body.media_items, 'media_items');
    }

    if (req.body.deleted_media_ids !== undefined) {
      req.body.deleted_media_ids = parseJsonField(req.body.deleted_media_ids, 'deleted_media_ids');
    }

    next();
  } catch (error) {
    next(error);
  }
}

module.exports = { parsePropertyMultipart };