import { type NextRequest } from "next/server";
import { and, eq, inArray, isNotNull, isNull, ne, or } from "drizzle-orm";
import { BulkFetchRecipeImagesRequestSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { recipes } from "@/lib/db/schema";
import { retrievePexelsKey, searchPexelsPhotos } from "@/lib/images/pexels";
import { detectImageMimeType, saveRecipeImage } from "@/lib/images/uploads";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

const MAX_BATCH_SIZE = 50;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 10_000;

function isAllowedPexelsImageUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" && parsed.hostname === "images.pexels.com";
  } catch {
    return false;
  }
}

async function readResponseBytesWithLimit(
  response: Response,
  maxBytes: number,
): Promise<Buffer | null> {
  const contentLengthHeader = response.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      return null;
    }
  }

  if (!response.body) {
    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > maxBytes) return null;
    return Buffer.from(arrayBuffer);
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks, totalBytes);
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  let rawBody: unknown = {};
  const rawText = await request.text().catch(() => "");
  if (rawText.trim().length > 0) {
    try {
      rawBody = JSON.parse(rawText);
    } catch {
      return err(ErrorCodes.VALIDATION_ERROR, "Invalid bulk image fetch request", 400);
    }
  }

  const parsed = BulkFetchRecipeImagesRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, "Invalid bulk image fetch request", 400);
  }

  const pexelsKey = await retrievePexelsKey();
  if (!pexelsKey) {
    return err(ErrorCodes.IMAGES_NOT_CONFIGURED, "Pexels API key is not configured", 400);
  }

  const uniqueRecipeIds = parsed.data.recipeIds
    ? Array.from(new Set(parsed.data.recipeIds))
    : undefined;

  if (uniqueRecipeIds && uniqueRecipeIds.length === 0) {
    return ok({
      updated: 0,
      skipped: 0,
      failed: 0,
      totalMissing: 0,
      remainingMissing: 0,
    });
  }

  const missingImageCondition = or(isNull(recipes.imageUrl), eq(recipes.imageUrl, ""));
  const whereClause = uniqueRecipeIds
    ? and(missingImageCondition, inArray(recipes.id, uniqueRecipeIds))
    : missingImageCondition;

  const missingRows = await db
    .select({ id: recipes.id, name: recipes.name })
    .from(recipes)
    .where(whereClause);

  let skipped = 0;
  if (uniqueRecipeIds) {
    const alreadyWithImageRows = await db
      .select({ id: recipes.id })
      .from(recipes)
      .where(
        and(
          inArray(recipes.id, uniqueRecipeIds),
          isNotNull(recipes.imageUrl),
          ne(recipes.imageUrl, ""),
        ),
      );
    skipped += alreadyWithImageRows.length;
  }

  const totalMissing = missingRows.length;
  const batch = missingRows.slice(0, MAX_BATCH_SIZE);
  const remainingMissing = Math.max(0, totalMissing - batch.length);

  let updated = 0;
  let failed = 0;

  for (const recipe of batch) {
    try {
      const photos = await searchPexelsPhotos(recipe.name, { timeoutMs: FETCH_TIMEOUT_MS });
      const firstPhoto = photos[0];
      if (!firstPhoto) {
        skipped += 1;
        continue;
      }

      if (!isAllowedPexelsImageUrl(firstPhoto.url)) {
        failed += 1;
        continue;
      }

      const imageResponse = await fetch(firstPhoto.url, {
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        redirect: "error",
      });
      if (!imageResponse.ok) {
        failed += 1;
        continue;
      }

      const buffer = await readResponseBytesWithLimit(imageResponse, MAX_IMAGE_BYTES);
      if (!buffer || !detectImageMimeType(buffer)) {
        failed += 1;
        continue;
      }

      const imageUrl = saveRecipeImage(recipe.id, buffer);
      await db.update(recipes).set({ imageUrl }).where(eq(recipes.id, recipe.id));
      updated += 1;
    } catch {
      failed += 1;
    }
  }

  return ok({
    updated,
    skipped,
    failed,
    totalMissing,
    remainingMissing,
  });
}
