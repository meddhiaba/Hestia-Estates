const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { storageConfig } = require('../../config/propertyMediaStorage');

// Ensures dir.
function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

// Normalizes extension.
function normalizeExtension(originalName, mimetype) {
  const extFromName = path.extname(originalName || '').toLowerCase();
  if (extFromName) return extFromName;

  switch (mimetype) {
    case 'image/jpeg':
      return '.jpg';
    case 'image/png':
      return '.png';
    case 'image/webp':
      return '.webp';
    case 'image/gif':
      return '.gif';
    case 'model/gltf-binary':
      return '.glb';
    case 'model/gltf+json':
      return '.gltf';
    default:
      return '.bin';
  }
}

// Saves many.
async function saveMany({ propertyId, files = [] }) {
  const root = path.resolve(process.cwd(), storageConfig.localRoot);
  const propertyDir = path.join(root, propertyId);

  ensureDir(propertyDir);

  const saved = [];

  for (const file of files) {
    const ext = normalizeExtension(file.originalname, file.mimetype);
    const filename = `${crypto.randomUUID()}${ext}`;
    const absolutePath = path.join(propertyDir, filename);

    await fs.promises.writeFile(absolutePath, file.buffer);

  saved.push({
    storage_key: `${propertyId}/${filename}`,
    url: `${storageConfig.publicBaseUrl.replace(/\/+$/, '')}/${propertyId}/${filename}`,
    mime_type: file.mimetype || null,
    file_size: file.size ?? null,
    absolute_path: absolutePath,
  });
  }

  return saved;
}

// Handles delete by storage keys.
async function deleteByStorageKeys(storageKeys = []) {
  const root = path.resolve(process.cwd(), storageConfig.localRoot);

  for (const storageKey of storageKeys) {
    if (!storageKey) continue;

const relativePath = String(storageKey)
  .replace(/^\/+/, '')
  .replace(/^properties[\\/]/, '');

const absolutePath = path.join(root, relativePath);

    try {
      await fs.promises.unlink(absolutePath);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
}

module.exports = {
  saveMany,
  deleteByStorageKeys,
};

//old beokzn code
/*
const path = require('path');
const { storageConfig } = require('../../config/propertyMediaStorage');

// Saves many.
function saveMany({ propertyId, files = [] }) {
  return files.map((file) => {
    const filename = path.basename(file.filename);
    const storage_key = `properties/${propertyId}/${filename}`;
    const url = `${storageConfig.publicBaseUrl}/${filename}`;

    return {
      storage_key,
      url,
      mime_type: file.mimetype || null,
      file_size: file.size ?? null,
    };
  });
}

module.exports = { saveMany };
*/
