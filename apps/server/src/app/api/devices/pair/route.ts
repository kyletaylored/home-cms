import { type NextRequest } from "next/server";
import { PairDeviceSchema } from "@home-cms/shared";
import { cookieOptions } from "@/lib/auth/cookie-secure";
import {
  DEVICE_COOKIE_MAX_AGE_SECONDS,
  DEVICE_COOKIE_NAME,
  pairDevice,
} from "@/lib/auth/devices";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

// Public endpoint: a fresh kitchen tablet has no login cookie yet. Exchanges
// a single-use, 10-minute setup code or link token for a long-lived HttpOnly
// device cookie and enables kiosk mode.
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = PairDeviceSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, "Enter a setup code or open a setup link", 400);
  }

  const paired = pairDevice({
    code: parsed.data.code,
    token: parsed.data.token,
  });

  if (!paired) {
    return err(
      ErrorCodes.UNAUTHORIZED,
      "Setup code is invalid or expired. Ask a parent for a new link.",
      401,
    );
  }

  const response = ok({ device: paired.device });
  const attrs = cookieOptions(DEVICE_COOKIE_MAX_AGE_SECONDS, request);
  response.cookies.set(DEVICE_COOKIE_NAME, paired.deviceToken, attrs);
  response.cookies.set("kiosk_mode", "1", attrs);
  return response;
}
