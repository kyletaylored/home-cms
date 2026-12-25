import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { recipes, users } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { signAccessToken } from "@/lib/auth/jwt";
import * as pexels from "@/lib/images/pexels";
import * as uploads from "@/lib/images/uploads";
import { POST } from "./route";

const VALID_JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);

async function createUser(role: string) {
  const id = randomUUID();
  await db.insert(users).values({
    id,
    name: `BulkImg ${role}`,
    username: `bulk-img-${role}-${id.slice(0, 8)}`,
    passwordHash: await hashPassword("pw"),
    role,
  });
  return { id, token: await signAccessToken(id) };
}

async function createRecipe(name: string, imageUrl: string | null = null) {
  const id = randomUUID();
  await db.insert(recipes).values({
    id,
    name,
    imageUrl,
  });
  return id;
}

function bulkFetchReq(body?: unknown, token?: string) {
  return new NextRequest("http://localhost/api/recipes/images/bulk-fetch", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe("POST /api/recipes/images/bulk-fetch", () => {
  const createdRecipeIds: string[] = [];

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(async () => {
    while (createdRecipeIds.length > 0) {
      const id = createdRecipeIds.pop();
      if (id) {
        await db.delete(recipes).where(eq(recipes.id, id));
      }
    }
  });

  it("returns 401 without auth", async () => {
    const res = await POST(bulkFetchReq({}));
    expect(res.status).toBe(401);
  });

  it("returns 403 for household_member", async () => {
    const member = await createUser("household_member");
    const res = await POST(bulkFetchReq({}, member.token));
    expect(res.status).toBe(403);
  });

  it("returns 400 VALIDATION_ERROR with static message for invalid request body", async () => {
    const manager = await createUser("family_manager");
    const tooManyIds = Array.from({ length: 51 }, (_, i) => `id-${i}`);
    const res = await POST(bulkFetchReq({ recipeIds: tooManyIds }, manager.token));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.data).toBeNull();
    expect(json.error).toEqual({
      code: "VALIDATION_ERROR",
      message: "Invalid bulk image fetch request",
    });
  });

  it("returns 400 IMAGES_NOT_CONFIGURED when Pexels API key is missing", async () => {
    const manager = await createUser("family_manager");
    vi.spyOn(pexels, "retrievePexelsKey").mockResolvedValue(null);

    const res = await POST(bulkFetchReq({}, manager.token));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.data).toBeNull();
    expect(json.error).toEqual({
      code: "IMAGES_NOT_CONFIGURED",
      message: "Pexels API key is not configured",
    });
  });

  it("downloads Pexels image locally, updates DB, and skips recipes that already have images", async () => {
    const manager = await createUser("family_manager");
    const missingId = await createRecipe(`Bulk Pasta ${randomUUID().slice(0, 6)}`, null);
    const existingId = await createRecipe(
      `Existing Soup ${randomUUID().slice(0, 6)}`,
      "/api/uploads/recipes/existing.jpg",
    );
    createdRecipeIds.push(missingId, existingId);

    vi.spyOn(pexels, "retrievePexelsKey").mockResolvedValue("test-key");
    const searchSpy = vi.spyOn(pexels, "searchPexelsPhotos").mockResolvedValue([
      {
        id: 123,
        url: "https://images.pexels.com/photos/123/pexels-photo-123.jpeg",
        thumbnail: "https://images.pexels.com/photos/123/thumb.jpeg",
        photographer: "Jane Doe",
      },
    ]);
    const saveSpy = vi
      .spyOn(uploads, "saveRecipeImage")
      .mockImplementation((id) => `/api/uploads/recipes/${id}-saved.jpg`);
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(VALID_JPEG_BYTES, {
        status: 200,
        headers: { "content-type": "image/jpeg" },
      }),
    );

    const res = await POST(
      bulkFetchReq({ recipeIds: [missingId, existingId] }, manager.token),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.error).toBeNull();
    expect(json.data).toEqual({
      updated: 1,
      skipped: 1,
      failed: 0,
      totalMissing: 1,
      remainingMissing: 0,
    });

    expect(searchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://images.pexels.com/photos/123/pexels-photo-123.jpeg",
      expect.objectContaining({ redirect: "error" }),
    );
    expect(saveSpy).toHaveBeenCalledTimes(1);

    const updatedRow = await db.query.recipes.findFirst({ where: eq(recipes.id, missingId) });
    expect(updatedRow?.imageUrl).toBe(`/api/uploads/recipes/${missingId}-saved.jpg`);

    const untouchedRow = await db.query.recipes.findFirst({ where: eq(recipes.id, existingId) });
    expect(untouchedRow?.imageUrl).toBe("/api/uploads/recipes/existing.jpg");
  });

  it("handles Pexels misses, bad image bytes, and disallowed URLs without failing the batch", async () => {
    const manager = await createUser("family_manager");
    const missId = await createRecipe(`Miss Recipe ${randomUUID().slice(0, 6)}`, null);
    const badBytesId = await createRecipe(`Bad Bytes ${randomUUID().slice(0, 6)}`, null);
    const evilHostId = await createRecipe(`Evil Host ${randomUUID().slice(0, 6)}`, null);
    const httpSchemeId = await createRecipe(`Http Scheme ${randomUUID().slice(0, 6)}`, null);
    const okId = await createRecipe(`Good Recipe ${randomUUID().slice(0, 6)}`, null);
    createdRecipeIds.push(missId, badBytesId, evilHostId, httpSchemeId, okId);

    vi.spyOn(pexels, "retrievePexelsKey").mockResolvedValue("test-key");
    vi.spyOn(pexels, "searchPexelsPhotos").mockImplementation(async (query) => {
      if (query.startsWith("Miss Recipe")) return [];
      if (query.startsWith("Bad Bytes")) {
        return [
          {
            id: 1,
            url: "https://images.pexels.com/photos/1/bad.jpg",
            thumbnail: "https://images.pexels.com/photos/1/thumb.jpg",
            photographer: "A",
          },
        ];
      }
      if (query.startsWith("Evil Host")) {
        return [
          {
            id: 2,
            url: "https://evil.example.com/photo.jpg",
            thumbnail: "https://evil.example.com/thumb.jpg",
            photographer: "B",
          },
        ];
      }
      if (query.startsWith("Http Scheme")) {
        return [
          {
            id: 3,
            url: "http://images.pexels.com/photos/3/insecure.jpg",
            thumbnail: "http://images.pexels.com/photos/3/thumb.jpg",
            photographer: "C",
          },
        ];
      }
      return [
        {
          id: 4,
          url: "https://images.pexels.com/photos/4/good.jpg",
          thumbnail: "https://images.pexels.com/photos/4/thumb.jpg",
          photographer: "D",
        },
      ];
    });
    vi.spyOn(uploads, "saveRecipeImage").mockImplementation(
      (id) => `/api/uploads/recipes/${id}-ok.jpg`,
    );
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/bad.jpg")) {
        return new Response(new Uint8Array([0x47, 0x49, 0x46, 0x38]), { status: 200 });
      }
      return new Response(VALID_JPEG_BYTES, { status: 200 });
    });

    const res = await POST(
      bulkFetchReq(
        { recipeIds: [missId, badBytesId, evilHostId, httpSchemeId, okId] },
        manager.token,
      ),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data).toEqual({
      updated: 1,
      skipped: 1,
      failed: 3,
      totalMissing: 5,
      remainingMissing: 0,
    });

    // Ensure fetch was never called for evil.example.com or http://images.pexels.com
    const fetchedUrls = fetchSpy.mock.calls.map(([u]) => String(u));
    expect(fetchedUrls).not.toContain("https://evil.example.com/photo.jpg");
    expect(fetchedUrls).not.toContain("http://images.pexels.com/photos/3/insecure.jpg");
    expect(fetchedUrls).toHaveLength(2);

    const okRow = await db.query.recipes.findFirst({ where: eq(recipes.id, okId) });
    expect(okRow?.imageUrl).toBe(`/api/uploads/recipes/${okId}-ok.jpg`);
  });
});
