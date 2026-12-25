import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { familyMembers } from "@/lib/db/schema";
import {
  saveMemberAvatar,
  deleteMemberAvatar,
  detectImageMimeType,
} from "@/lib/images/uploads";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const existing = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.id, params.id),
  });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Family member not found", 404);

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("image");
  if (!(file instanceof File)) {
    return err(ErrorCodes.VALIDATION_ERROR, "Image file is required", 400);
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

  const avatarUrl = saveMemberAvatar(params.id, buffer);

  await db
    .update(familyMembers)
    .set({ avatarUrl })
    .where(eq(familyMembers.id, params.id));

  // Delete the previous uploaded file only after the new file is saved and persisted.
  if (existing.avatarUrl && existing.avatarUrl !== avatarUrl) {
    deleteMemberAvatar(existing.avatarUrl);
  }

  return ok({ avatarUrl });
}

// Reverts to the icon/initials fallback by clearing the custom upload.
export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const existing = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.id, params.id),
  });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Family member not found", 404);

  await db
    .update(familyMembers)
    .set({ avatarUrl: null })
    .where(eq(familyMembers.id, params.id));

  deleteMemberAvatar(existing.avatarUrl);

  return ok({});
}
