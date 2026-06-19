const fs = require("fs/promises");
const path = require("path");

const PROFILE_UPLOAD_ROOT = path.resolve(process.cwd(), "public", "uploads", "profiles");
const PROFILE_PUBLIC_PREFIX = "/assets/uploads/profiles/";

// Builds profile photo url.
function buildProfilePhotoUrl(filename) {
  const safeFilename = String(filename || "").trim();
  if (!safeFilename) return null;
  return `${PROFILE_PUBLIC_PREFIX}${safeFilename}`;
}

// Handles is managed profile photo url.
function isManagedProfilePhotoUrl(url) {
  const value = String(url || "").trim();
  return value.startsWith(PROFILE_PUBLIC_PREFIX);
}

// Resolves profile photo absolute path.
function resolveProfilePhotoAbsolutePath(url) {
  if (!isManagedProfilePhotoUrl(url)) return null;
  const filename = String(url).slice(PROFILE_PUBLIC_PREFIX.length).trim();
  if (!filename || filename.includes("/") || filename.includes("\\") || filename.includes("..")) {
    return null;
  }
  return path.join(PROFILE_UPLOAD_ROOT, filename);
}

// Handles delete managed profile photo by url.
async function deleteManagedProfilePhotoByUrl(url) {
  const absolutePath = resolveProfilePhotoAbsolutePath(url);
  if (!absolutePath) return;
  try {
    await fs.unlink(absolutePath);
  } catch (error) {
    if (error && error.code !== "ENOENT") {
      throw error;
    }
  }
}

module.exports = {
  PROFILE_UPLOAD_ROOT,
  PROFILE_PUBLIC_PREFIX,
  buildProfilePhotoUrl,
  isManagedProfilePhotoUrl,
  resolveProfilePhotoAbsolutePath,
  deleteManagedProfilePhotoByUrl,
};
