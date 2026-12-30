import { type NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/middleware";
import { memberIdOfUser } from "@/lib/family/memberOfUser";
import { addPhoto, getPhotos } from "@/lib/photos/service";
import { err, ok, respond } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  return ok(await getPhotos());
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("image");
  if (!(file instanceof File)) return err(ErrorCodes.VALIDATION_ERROR, "Image file is required", 400);
  if (file.size > MAX_UPLOAD_BYTES) return err(ErrorCodes.VALIDATION_ERROR, "Image must be under 5MB", 400);
  const takenAt = z.iso.datetime({ offset: true }).nullable().safeParse(formData?.get("takenAt") ?? null);
  if (!takenAt.success) return err(ErrorCodes.VALIDATION_ERROR, "takenAt must be an ISO time with a zone", 400);

  const data = Buffer.from(await file.arrayBuffer());
  return respond(
    async () =>
      addPhoto(
        data,
        takenAt.data && new Date(takenAt.data).toISOString(),
        await memberIdOfUser(authResult.user.id),
      ),
    201,
  );
}
