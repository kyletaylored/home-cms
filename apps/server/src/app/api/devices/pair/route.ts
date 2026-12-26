import { type NextRequest } from "next/server";
import { PairDeviceSchema } from "@home-cms/shared";
import { cookieOptions } from "@/lib/auth/cookie-secure";
import { DEVICE_COOKIE_MAX_AGE_SECONDS, DEVICE_COOKIE_NAME, pairDevice } from "@/lib/auth/devices";
import { invalidateRefreshToken } from "@/lib/auth/jwt";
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
  const attrs = cookieOptions(DEVICE_COOKIE_MAX_AGE_SECONDS, request);
  response.cookies.set(DEVICE_COOKIE_NAME, paired.deviceToken, attrs);
  response.cookies.set("kiosk_mode", "1", attrs);

  // Whoever was signed in on this tablet is signed out of it. A login wins over the screen's cookie, so leaving it
  // would keep that person's access on the kitchen wall.
  const refreshToken = request.cookies.get("refreshToken")?.value;
  if (refreshToken) await invalidateRefreshToken(refreshToken);
  response.cookies.delete("accessToken");
  response.cookies.delete("refreshToken");
  return response;
}
