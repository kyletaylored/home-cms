import { describe, it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { existsSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { recipes, users } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { signAccessToken } from "@/lib/auth/jwt";
import { createRecipe } from "@/test/fixtures";
import { UPLOADS_DIR } from "@/lib/images/uploads";
import { POST } from "./route";

const JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const WEBP_BYTES = Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8 ", "latin1");

async function createUser(role: string) {
  const id = randomUUID();
  await db.insert(users).values({
    id,
    name: `Recipe ${role}`,
    username: `recipe-img-${role}-${id.slice(0, 8)}`,
    passwordHash: await hashPassword("pw"),
    role,
  });
  return { id, token: await signAccessToken(id) };
}

function uploadReq(recipeId: string, file: File | null, token?: string) {
  const formData = new FormData();
  if (file) formData.set("image", file);
  return new NextRequest(`http://localhost/api/recipes/${recipeId}/image`, {
    method: "POST",
    headers: token ? { authorization: `Bearer ${token}` } : undefined,
    body: formData,
  });
}

function cleanupImageUrl(imageUrl: string | null | undefined) {
  if (!imageUrl) return;
  const filename = imageUrl.split("/").pop();
  if (!filename) return;
  const filePath = join(UPLOADS_DIR, filename);
  if (existsSync(filePath)) unlinkSync(filePath);
}

describe("POST /api/recipes/[id]/image", () => {
  it("returns 401 without auth", async () => {
    const recipeId = await createRecipe({ name: `Auth ${randomUUID()}` });
    const file = new File([PNG_BYTES], "dish.png", { type: "image/png" });
    const res = await POST(uploadReq(recipeId, file), { params: Promise.resolve({ id: recipeId }) });
    expect(res.status).toBe(401);
  });

  it("returns 403 for household_member", async () => {
    const member = await createUser("household_member");
    const recipeId = await createRecipe({ name: `RBAC ${randomUUID()}` });
    const file = new File([PNG_BYTES], "dish.png", { type: "image/png" });
    const res = await POST(uploadReq(recipeId, file, member.token), {
      params: Promise.resolve({ id: recipeId }),
    });
    expect(res.status).toBe(403);
  });

  it("returns 404 for unknown recipe", async () => {
    const manager = await createUser("family_manager");
    const missingId = randomUUID();
    const file = new File([PNG_BYTES], "dish.png", { type: "image/png" });
    const res = await POST(uploadReq(missingId, file, manager.token), {
      params: Promise.resolve({ id: missingId }),
    });
    expect(res.status).toBe(404);
  });

  it("returns 400 when image file is missing", async () => {
    const manager = await createUser("family_manager");
    const recipeId = await createRecipe({ name: `Missing ${randomUUID()}` });
    const res = await POST(uploadReq(recipeId, null, manager.token), {
      params: Promise.resolve({ id: recipeId }),
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it.each([
    ["html disguised as png", Buffer.from("<html><script>alert(1)</script></html>"), "evil.png", "image/png"],
    ["svg disguised as png", Buffer.from("<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>"), "evil.png", "image/png"],
    ["text disguised as png", Buffer.from("hello world"), "note.png", "image/png"],
    ["gif disguised as png", Buffer.from("GIF89a\x01\x00\x01\x00", "latin1"), "anim.png", "image/png"],
    ["empty file", Buffer.alloc(0), "empty.jpg", "image/jpeg"],
    ["truncated png header", Buffer.from([0x89, 0x50, 0x4e, 0x47]), "short.png", "image/png"],
    ["truncated jpeg header", Buffer.from([0xff, 0xd8]), "short.jpg", "image/jpeg"],
    ["truncated webp header", Buffer.from("RIFF\x00\x00\x00\x00WEB", "latin1"), "short.webp", "image/webp"],
  ])("rejects spoofed/invalid upload: %s", async (_label, bytes, filename, mimeType) => {
    const manager = await createUser("family_manager");
    const recipeId = await createRecipe({ name: `Spoof ${randomUUID()}` });
    const file = new File([bytes], filename, { type: mimeType });
    const res = await POST(uploadReq(recipeId, file, manager.token), {
      params: Promise.resolve({ id: recipeId }),
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");

    const [row] = await db.select().from(recipes).where(eq(recipes.id, recipeId));
    expect(row.imageUrl).toBeNull();
  });

  it("rejects files over 5MB", async () => {
    const manager = await createUser("family_manager");
    const recipeId = await createRecipe({ name: `Big ${randomUUID()}` });
    const big = Buffer.concat([JPEG_BYTES, Buffer.alloc(5 * 1024 * 1024)]);
    const file = new File([big], "big.jpg", { type: "image/jpeg" });
    const res = await POST(uploadReq(recipeId, file, manager.token), {
      params: Promise.resolve({ id: recipeId }),
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it.each([
    ["jpeg", JPEG_BYTES, "dish.jpg", "image/jpeg", ".jpg"],
    ["png", PNG_BYTES, "dish.png", "image/png", ".png"],
    ["webp", WEBP_BYTES, "dish.webp", "image/webp", ".webp"],
    ["jpeg with wrong declared mime and extension", JPEG_BYTES, "dish.png", "image/png", ".jpg"],
    ["webp with empty declared mime", WEBP_BYTES, "dish.bin", "", ".webp"],
  ])("accepts valid %s and derives extension from real bytes", async (_label, bytes, filename, mimeType, expectedExt) => {
    const manager = await createUser("family_manager");
    const recipeId = await createRecipe({ name: `Valid ${randomUUID()}` });
    const file = new File([bytes], filename, { type: mimeType });
    const res = await POST(uploadReq(recipeId, file, manager.token), {
      params: Promise.resolve({ id: recipeId }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    const imageUrl: string = body.data.imageUrl;
    try {
      expect(imageUrl).toMatch(new RegExp(`^/api/uploads/recipes/${recipeId}-\\d+\\${expectedExt}$`));
      const [row] = await db.select().from(recipes).where(eq(recipes.id, recipeId));
      expect(row.imageUrl).toBe(imageUrl);
    } finally {
      cleanupImageUrl(imageUrl);
    }
  });
});
