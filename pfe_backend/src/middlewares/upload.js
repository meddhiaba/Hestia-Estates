const multer = require('multer');
const { storageConfig } = require('../config/propertyMediaStorage');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: storageConfig.maxFileSize,
    files: storageConfig.maxFiles,
  },
  fileFilter: (req, file, callback) => {
    if (!storageConfig.allowedMimes.includes(file.mimetype)) {
      return callback(new Error('Only supported property media files are allowed'));
    }
    callback(null, true);
  },
});

// Keep any() for compatibility with current frontend until we tighten the contract.
const uploadPropertyMedia = upload.any();

module.exports = { uploadPropertyMedia };

//old broken code 
/*
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { storageConfig } = require('../config/propertyMediaStorage');

// Ensures dir.
function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

const localUploadRoot = path.resolve(process.cwd(), storageConfig.localRoot);

const storage = multer.diskStorage({
  destination: (req, file, callbackfuction) => {
    try {
      ensureDir(localUploadRoot);
      callbackfuction(null, localUploadRoot);
    } 
    catch (err) {
      callbackfuction(err);
    }
  },
  filename: (req, file, callbackfuction) => {
    const ext = path.extname(file.originalname || '') || '.jpg';
    callbackfuction(null, `${crypto.randomUUID()}${ext.toLowerCase()}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: storageConfig.maxFileSize, files: storageConfig.maxFiles },
  fileFilter: (req, file, callbackfuction) => {
    if (!storageConfig.allowedMimes.includes(file.mimetype)) {
      return callbackfuction(new Error('Only image uploads are allowed'));
    }
    callbackfuction(null, true);
  },
});

//const uploadPropertyMedia = upload.array('images', storageConfig.maxFiles);
const uploadPropertyMedia = upload.any();

module.exports = { uploadPropertyMedia };
*/

