const mode = process.env.PROPERTY_MEDIA_STORAGE || 'local';

const storageConfig = {
  mode,
  localRoot: process.env.PROPERTY_MEDIA_LOCAL_ROOT || 'public/uploads/properties',
  publicBaseUrl: process.env.PROPERTY_MEDIA_PUBLIC_BASE_URL || '/uploads/properties',
  maxFileSize: Number(process.env.PROPERTY_MEDIA_MAX_FILE_SIZE || 50 * 1024 * 1024),
  maxFiles: Number(process.env.PROPERTY_MEDIA_MAX_FILES || 10),
  allowedMimes: [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
    'model/gltf-binary',
    'model/gltf+json',
    'application/octet-stream',
    'application/json',
  ],
};

module.exports = { storageConfig };
