const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

const { PROFILE_UPLOAD_ROOT } = require("../utils/profilePhoto");

const MAX_PROFILE_PHOTO_SIZE = Number(process.env.PROFILE_PHOTO_MAX_SIZE || 5 * 1024 * 1024);
const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

// Ensures dir.
function ensureDir() {
  fs.mkdirSync(PROFILE_UPLOAD_ROOT, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    try {
      ensureDir();
      cb(null, PROFILE_UPLOAD_ROOT);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || "") || ".jpg";
    cb(null, `${crypto.randomUUID()}${ext.toLowerCase()}`);
  },
});

const uploadProfilePhoto = multer({
  storage,
  limits: {
    fileSize: MAX_PROFILE_PHOTO_SIZE,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      cb(new Error("Only image uploads are allowed for profile photos."));
      return;
    }
    cb(null, true);
  },
});

module.exports = { uploadProfilePhoto };
