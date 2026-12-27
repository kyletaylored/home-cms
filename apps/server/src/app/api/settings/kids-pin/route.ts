import { type NextRequest } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { KIDS_PIN_MAX_LENGTH, KIDS_PIN_MIN_LENGTH } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { resetKidsPinLimiter } from "@/lib/auth/kids-pin";
import { setSetting } from "@/lib/db/settings";
import { SETTING_KEYS } from "@/lib/db/schema";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

const SetPinSchema = z.object({ pin: z.string().min(KIDS_PIN_MIN_LENGTH).max(KIDS_PIN_MAX_LENGTH).regex(/^\d+$/) });

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "admin");
  if (roleCheck) return roleCheck;

  const body = await request.json().catch(() => null);
  const parsed = SetPinSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  const hash = await bcrypt.hash(parsed.data.pin, 10);
  await setSetting(SETTING_KEYS.KIDS_MODE_PIN_HASH, hash);
  // A new PIN makes earlier wrong guesses meaningless — and is how a parent
  // clears a lockout without restarting the server.
  resetKidsPinLimiter();
  return ok({ success: true });
}
