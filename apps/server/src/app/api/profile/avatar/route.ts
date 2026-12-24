import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { requireAuth } from "@/lib/auth/middleware";
import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { saveUserAvatar, detectImageMimeType } from "@/lib/images/uploads";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const { user } = authResult;

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("image");
  if (!(file instanceof File)) {
    return err(ErrorCodes.VALIDATION_ERROR, "image file is required", 400);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return err(ErrorCodes.VALIDATION_ERROR, "Image must be under 5MB", 400);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return err(ErrorCodes.VALIDATION_ERROR, "Image must be under 5MB", 400);
  }
  if (!detectImageMimeType(buffer)) {
    return err(ErrorCodes.VALIDATION_ERROR, "Only JPEG, PNG, or WebP images are supported", 400);
  }

  const avatarUrl = saveUserAvatar(user.id, buffer);

  await db.update(users).set({ avatarUrl }).where(eq(users.id, user.id));

  return ok({ avatarUrl });
}

// Reverts to the Gravatar/initials fallback by clearing the custom upload.
export async function DELETE(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const { user } = authResult;

  await db.update(users).set({ avatarUrl: null }).where(eq(users.id, user.id));

  return ok({});
}
