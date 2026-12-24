import { describe, it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { existsSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { signAccessToken } from "@/lib/auth/jwt";
import { AVATAR_UPLOADS_DIR } from "@/lib/images/uploads";
import { POST } from "./route";

const JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const WEBP_BYTES = Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8 ", "latin1");

async function createUser() {
  const id = randomUUID();
  await db.insert(users).values({
    id,
    name: "Avatar Tester",
    username: `avatar-${id.slice(0, 8)}`,
    passwordHash: await hashPassword("pw"),
    role: "household_member",
  });
  return { id, token: await signAccessToken(id) };
}

function uploadReq(file: File | null, token?: string) {
  const formData = new FormData();
  if (file) formData.set("image", file);
  return new NextRequest("http://localhost/api/profile/avatar", {
    method: "POST",
    headers: token ? { authorization: `Bearer ${token}` } : undefined,
    body: formData,
  });
}

function cleanupAvatarUrl(avatarUrl: string | null | undefined) {
  if (!avatarUrl) return;
  const filename = avatarUrl.split("/").pop();
  if (!filename) return;
  const filePath = join(AVATAR_UPLOADS_DIR, filename);
  if (existsSync(filePath)) unlinkSync(filePath);
}

describe("POST /api/profile/avatar", () => {
  it("returns 401 without auth", async () => {
    const file = new File([PNG_BYTES], "avatar.png", { type: "image/png" });
    const res = await POST(uploadReq(file));
    expect(res.status).toBe(401);
  });

  it("returns 400 when image file is missing", async () => {
    const user = await createUser();
    const res = await POST(uploadReq(null, user.token));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it.each([
    ["html disguised as png", Buffer.from("<html><script>alert(1)</script></html>"), "evil.png", "image/png"],
    ["svg disguised as png", Buffer.from("<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>"), "evil.png", "image/png"],
    ["js disguised as jpg", Buffer.from("console.log('hi')"), "evil.jpg", "image/jpeg"],
    ["text disguised as png", Buffer.from("not actually an image"), "fake.png", "image/png"],
    ["gif disguised as png", Buffer.from("GIF89a\x01\x00\x01\x00", "latin1"), "anim.png", "image/png"],
    ["non-webp riff disguised as webp", Buffer.from("RIFF\x10\x00\x00\x00WAVEfmt ", "latin1"), "sound.webp", "image/webp"],
    ["empty file", Buffer.alloc(0), "empty.png", "image/png"],
    ["truncated png header", Buffer.from([0x89, 0x50, 0x4e, 0x47]), "short.png", "image/png"],
    ["truncated jpeg header", Buffer.from([0xff, 0xd8]), "short.jpg", "image/jpeg"],
    ["truncated webp header", Buffer.from("RIFF\x00\x00\x00\x00WEB", "latin1"), "short.webp", "image/webp"],
  ])("rejects spoofed/invalid upload: %s", async (_label, bytes, filename, mimeType) => {
    const user = await createUser();
    const file = new File([bytes], filename, { type: mimeType });
    const res = await POST(uploadReq(file, user.token));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");

    const [row] = await db.select().from(users).where(eq(users.id, user.id));
    expect(row.avatarUrl).toBeNull();
  });

  it("rejects files over 5MB", async () => {
    const user = await createUser();
    const big = Buffer.concat([PNG_BYTES, Buffer.alloc(5 * 1024 * 1024)]);
    const file = new File([big], "big.png", { type: "image/png" });
    const res = await POST(uploadReq(file, user.token));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it.each([
    ["jpeg", JPEG_BYTES, "photo.jpg", "image/jpeg", ".jpg"],
    ["png", PNG_BYTES, "photo.png", "image/png", ".png"],
    ["webp", WEBP_BYTES, "photo.webp", "image/webp", ".webp"],
    ["jpeg with wrong declared mime and extension", JPEG_BYTES, "actually-jpeg.png", "image/png", ".jpg"],
    ["png with octet-stream declared mime", PNG_BYTES, "no-mime.bin", "application/octet-stream", ".png"],
  ])("accepts valid %s and derives extension from real bytes", async (_label, bytes, filename, mimeType, expectedExt) => {
    const user = await createUser();
    const file = new File([bytes], filename, { type: mimeType });
    const res = await POST(uploadReq(file, user.token));
    expect(res.status).toBe(200);
    const body = await res.json();
    const avatarUrl: string = body.data.avatarUrl;
    try {
      expect(avatarUrl).toMatch(new RegExp(`^/api/uploads/avatars/${user.id}-\\d+\\${expectedExt}$`));
      const [row] = await db.select().from(users).where(eq(users.id, user.id));
      expect(row.avatarUrl).toBe(avatarUrl);
    } finally {
      cleanupAvatarUrl(avatarUrl);
    }
  });
});
