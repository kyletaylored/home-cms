import { type NextRequest } from "next/server";
import { PairDeviceSchema } from "@home-cms/shared";
import { pairDevice } from "@/lib/auth/devices";
import { becomeScreen } from "@/lib/auth/become-screen";
import { pairLockedFor, recordWrongPairCode } from "@/lib/auth/pair-limit";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

// Public: a new tablet has no login. Exchanges a single-use setup code or link token for the screen's own cookie and
// turns kiosk mode on.
export async function POST(request: NextRequest) {
  const parsed = PairDeviceSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, "Enter a setup code or open a setup link", 400);
  }

  // Only typed codes can be guessed, so only they are limited. That way nobody can block setup links with wrong codes.
  const isCode = !parsed.data.token;
  const lockedFor = isCode ? pairLockedFor(request.headers) : 0;
  if (lockedFor > 0) {
    const minutes = Math.ceil(lockedFor / 60);
    const locked = err(
      ErrorCodes.RATE_LIMITED,
      `Too many wrong codes. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}, or open the setup link`,
      429,
    );
    locked.headers.set("Retry-After", String(lockedFor));
    return locked;
  }

  const paired = pairDevice(parsed.data);
  if (!paired) {
    if (isCode) recordWrongPairCode(request.headers);
    return err(
      ErrorCodes.UNAUTHORIZED,
      "That code or link is wrong, expired or already used. Create a new one in Settings",
      401,
    );
  }

  const response = ok({ device: paired.device });
  await becomeScreen(request, response, paired.deviceToken);
  return response;
}
