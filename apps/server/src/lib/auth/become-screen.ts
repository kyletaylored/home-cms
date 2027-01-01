import type { NextRequest, NextResponse } from "next/server";
import { cookieOptions } from "./cookie-secure";
import { DEVICE_COOKIE_MAX_AGE_SECONDS, DEVICE_COOKIE_NAME } from "./devices";
import { endSession } from "./jwt";

/** Turns the browser that gets this response into a kitchen screen, in kiosk mode. */
export async function becomeScreen(request: NextRequest, response: NextResponse, deviceToken: string) {
  const attrs = cookieOptions(DEVICE_COOKIE_MAX_AGE_SECONDS, request);
  response.cookies.set(DEVICE_COOKIE_NAME, deviceToken, attrs);
  response.cookies.set("kiosk_mode", "1", attrs);

  // Whoever was signed in on this tablet is signed out of it. A login wins over the screen's cookie, so leaving it
  // would keep that person's access on the kitchen wall.
  const refreshToken = request.cookies.get("refreshToken")?.value;
  if (refreshToken) await endSession(refreshToken);
  response.cookies.delete("accessToken");
  response.cookies.delete("refreshToken");
}
