import { type NextRequest } from "next/server";
import { z } from "zod";
import { APP_ROTATION_GRACE_MS, rotateRefreshTokenOnce } from "@/lib/auth/jwt";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

const RefreshRequestSchema = z.object({ refreshToken: z.string() });

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = RefreshRequestSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  const result = await rotateRefreshTokenOnce(parsed.data.refreshToken, APP_ROTATION_GRACE_MS);
  if (!result) {
    return err(ErrorCodes.UNAUTHORIZED, "Invalid or expired refresh token", 401);
  }

  return ok(result);
}
