import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, unlinkSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";

// User-generated image uploads (recipe photos, profile avatars, member avatars)
// live next to the SQLite file (same DATABASE_PATH-relative directory the Docker
// volume already mounts), so they persist the same way the database does — see
// docker-compose.yml's `home_cms_data` volume.
const databasePath = process.env.DATABASE_PATH ?? "./data/home-cms.db";
const UPLOADS_ROOT = resolve(join(dirname(databasePath), "uploads"));
export const UPLOADS_DIR = join(UPLOADS_ROOT, "recipes");
export const AVATAR_UPLOADS_DIR = join(UPLOADS_ROOT, "avatars");
export const MEMBER_AVATAR_UPLOADS_DIR = join(UPLOADS_ROOT, "members");
export const PHOTO_UPLOADS_DIR = join(UPLOADS_ROOT, "photos");
const MEMBER_AVATAR_PUBLIC_PREFIX = "/api/uploads/members/";

export type SupportedImageMimeType = "image/jpeg" | "image/png" | "image/webp";

const ALLOWED_EXTENSIONS: Record<SupportedImageMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const RIFF_SIGNATURE = [0x52, 0x49, 0x46, 0x46]; // "RIFF"
const WEBP_SIGNATURE = [0x57, 0x45, 0x42, 0x50]; // "WEBP"

function matchesBytes(data: Uint8Array, signature: number[], offset = 0): boolean {
  if (data.length < offset + signature.length) return false;
  return signature.every((byte, index) => data[offset + index] === byte);
}

/**
 * Identifies an allowed image type strictly from its leading magic bytes,
 * ignoring any filename extension or browser-declared Content-Type.
 */
export function detectImageMimeType(data: Uint8Array): SupportedImageMimeType | null {
  if (matchesBytes(data, JPEG_SIGNATURE)) return "image/jpeg";
  if (matchesBytes(data, PNG_SIGNATURE)) return "image/png";
  if (
    data.length >= 12 &&
    matchesBytes(data, RIFF_SIGNATURE, 0) &&
    matchesBytes(data, WEBP_SIGNATURE, 8)
  ) {
    return "image/webp";
  }
  return null;
}

export function extensionForMimeType(mimeType: string): string | null {
  return Object.prototype.hasOwnProperty.call(ALLOWED_EXTENSIONS, mimeType)
    ? ALLOWED_EXTENSIONS[mimeType as SupportedImageMimeType]
    : null;
}

function saveImage(dir: string, publicPrefix: string, id: string, data: Buffer): string {
  const mimeType = detectImageMimeType(data);
  const ext = mimeType ? ALLOWED_EXTENSIONS[mimeType] : null;
  if (!ext) throw new Error("Unsupported image type");

  mkdirSync(dir, { recursive: true });
  const filename = `${id}-${Date.now()}.${ext}`;
  writeFileSync(join(dir, filename), data);
  return `${publicPrefix}/${filename}`;
}

export function saveRecipeImage(recipeId: string, data: Buffer): string {
  return saveImage(UPLOADS_DIR, "/api/uploads/recipes", recipeId, data);
}

export function saveUserAvatar(userId: string, data: Buffer): string {
  return saveImage(AVATAR_UPLOADS_DIR, "/api/uploads/avatars", userId, data);
}

export function saveMemberAvatar(memberId: string, data: Buffer): string {
  return saveImage(MEMBER_AVATAR_UPLOADS_DIR, "/api/uploads/members", memberId, data);
}

/** Returns the file's name, not a URL: photos are only served by /api/photos/[id]/image, which checks who asks. */
export function savePhoto(photoId: string, data: Buffer): string {
  return saveImage(PHOTO_UPLOADS_DIR, "", photoId, data).slice(1);
}

// Guards against path traversal (`../../etc/passwd`) — filename must resolve
// to a path directly inside the given upload directory.
function readFile(dir: string, filename: string): Buffer | null {
  const filePath = resolve(join(dir, filename));
  if (!filePath.startsWith(dir + sep)) return null;
  if (!existsSync(filePath)) return null;
  return readFileSync(filePath);
}

export function readUploadedFile(filename: string): Buffer | null {
  return readFile(UPLOADS_DIR, filename);
}

export function readUploadedAvatar(filename: string): Buffer | null {
  return readFile(AVATAR_UPLOADS_DIR, filename);
}

export function readUploadedMemberAvatar(filename: string): Buffer | null {
  return readFile(MEMBER_AVATAR_UPLOADS_DIR, filename);
}

export function readPhoto(fileName: string): Buffer | null {
  return readFile(PHOTO_UPLOADS_DIR, fileName);
}

/** `fileName` comes from the photos table. A file that is already gone is fine. */
export function deletePhotoFile(fileName: string): void {
  rmSync(join(PHOTO_UPLOADS_DIR, fileName), { force: true });
}

/**
 * Best-effort removal of a stored member avatar upload. Silently ignores null,
 * external URLs, path-traversal attempts, and missing files (ENOENT).
 */
export function deleteMemberAvatar(avatarUrl: string | null | undefined): void {
  if (!avatarUrl || !avatarUrl.startsWith(MEMBER_AVATAR_PUBLIC_PREFIX)) return;
  const filename = avatarUrl.slice(MEMBER_AVATAR_PUBLIC_PREFIX.length);
  if (!filename || filename.includes("/") || filename.includes("\\")) return;

  const filePath = resolve(join(MEMBER_AVATAR_UPLOADS_DIR, filename));
  if (!filePath.startsWith(MEMBER_AVATAR_UPLOADS_DIR + sep)) return;

  try {
    unlinkSync(filePath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
      // Best-effort cleanup; leave non-ENOENT failures non-fatal.
    }
  }
}
