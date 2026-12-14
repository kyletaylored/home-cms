import { type NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/middleware";
import { checkKidsModePin, pinAttemptKey, pinLockedResponse } from "@/lib/auth/kids-pin";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

const VerifyPinSchema = z.object({ pin: z.string() });

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  const parsed = VerifyPinSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  const result = await checkKidsModePin(parsed.data.pin, pinAttemptKey(authResult.user.id, request.headers));
  if (result.status === "locked") return pinLockedResponse(result.retryAfterSeconds);
  return ok({ valid: result.status === "ok" });
}
