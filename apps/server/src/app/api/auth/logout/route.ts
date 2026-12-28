import { type NextRequest } from "next/server";
import { z } from "zod";
import { endSession } from "@/lib/auth/jwt";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

const LogoutRequestSchema = z.object({ refreshToken: z.string() });

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = LogoutRequestSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  await endSession(parsed.data.refreshToken);
  return ok({});
}
