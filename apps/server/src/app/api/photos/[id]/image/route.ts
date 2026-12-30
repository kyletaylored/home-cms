import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { requireAuthOrDevice } from "@/lib/auth/middleware";
import { isChild } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { photos } from "@/lib/db/schema";
import { detectImageMimeType, readPhoto } from "@/lib/images/uploads";
import { err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const photo = await db.query.photos.findFirst({ where: eq(photos.id, params.id) });
  const maySeeHidden = authResult.kind === "user" && !isChild(authResult.user);
  const data = photo && (photo.hidden === 0 || maySeeHidden) ? readPhoto(photo.fileName) : null;
  const contentType = data && detectImageMimeType(data);
  if (!contentType) return err(ErrorCodes.NOT_FOUND, "Photo not found", 404);

  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
      // Only this browser may keep it, never a proxy in between. Not for long: a photo can be hidden or deleted.
      "Cache-Control": "private, max-age=86400",
    },
  });
}
