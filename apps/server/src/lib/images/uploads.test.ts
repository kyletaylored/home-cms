import { describe, it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { existsSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import {
  AVATAR_UPLOADS_DIR,
  UPLOADS_DIR,
  detectImageMimeType,
  extensionForMimeType,
  saveRecipeImage,
  saveUserAvatar,
} from "./uploads";

const JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const WEBP_BYTES = Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8 ", "latin1");

function removeSaved(dir: string, url: string) {
  const filename = url.split("/").pop();
  if (!filename) return;
  const fullPath = join(dir, filename);
  if (existsSync(fullPath)) unlinkSync(fullPath);
}

describe("detectImageMimeType", () => {
  it("detects JPEG, PNG, and WebP from magic bytes", () => {
    expect(detectImageMimeType(JPEG_BYTES)).toBe("image/jpeg");
    expect(detectImageMimeType(PNG_BYTES)).toBe("image/png");
    expect(detectImageMimeType(WEBP_BYTES)).toBe("image/webp");
  });

  it("rejects empty and truncated signatures", () => {
    expect(detectImageMimeType(Buffer.alloc(0))).toBeNull();
    expect(detectImageMimeType(Buffer.from([0xff, 0xd8]))).toBeNull();
    expect(detectImageMimeType(Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
    expect(detectImageMimeType(Buffer.from("RIFF\x00\x00\x00\x00WEB", "latin1"))).toBeNull();
  });

  it("rejects unsupported formats and spoofable text content", () => {
    expect(detectImageMimeType(Buffer.from("GIF89a\x01\x00\x01\x00", "latin1"))).toBeNull();
    expect(detectImageMimeType(Buffer.from("RIFF\x10\x00\x00\x00WAVEfmt ", "latin1"))).toBeNull();
    expect(detectImageMimeType(Buffer.from("<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>"))).toBeNull();
    expect(detectImageMimeType(Buffer.from("<html><script>alert(1)</script></html>"))).toBeNull();
    expect(detectImageMimeType(Buffer.from("plain text"))).toBeNull();
  });
});

describe("extensionForMimeType", () => {
  it("returns extensions only for own allowed MIME types", () => {
    expect(extensionForMimeType("image/jpeg")).toBe("jpg");
    expect(extensionForMimeType("image/png")).toBe("png");
    expect(extensionForMimeType("image/webp")).toBe("webp");
    expect(extensionForMimeType("image/gif")).toBeNull();
    expect(extensionForMimeType("image/svg+xml")).toBeNull();
    expect(extensionForMimeType("toString")).toBeNull();
    expect(extensionForMimeType("constructor")).toBeNull();
  });
});

describe("saveRecipeImage and saveUserAvatar", () => {
  it("derives the saved extension from real bytes", () => {
    const id = `test-${randomUUID()}`;
    const recipeUrl = saveRecipeImage(id, WEBP_BYTES);
    const avatarUrl = saveUserAvatar(id, JPEG_BYTES);
    try {
      expect(recipeUrl).toMatch(/^\/api\/uploads\/recipes\/.+\.webp$/);
      expect(avatarUrl).toMatch(/^\/api\/uploads\/avatars\/.+\.jpg$/);
    } finally {
      removeSaved(UPLOADS_DIR, recipeUrl);
      removeSaved(AVATAR_UPLOADS_DIR, avatarUrl);
    }
  });

  it("throws when given non-image bytes", () => {
    expect(() => saveRecipeImage(`bad-${randomUUID()}`, Buffer.from("not an image"))).toThrow(
      "Unsupported image type",
    );
    expect(() => saveUserAvatar(`bad-${randomUUID()}`, Buffer.from("<script>alert(1)</script>"))).toThrow(
      "Unsupported image type",
    );
  });
});
