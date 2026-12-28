import { cookies } from "next/headers";
import { endSession } from "@/lib/auth/jwt";
import { ok } from "@/lib/api/response";

// Cookie-based logout for the web app (distinct from /api/auth/logout, which
// is the Bearer-token flow used by the mobile client).
export async function POST() {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get("refreshToken")?.value;
  if (refreshToken) await endSession(refreshToken);

  cookieStore.delete("accessToken");
  cookieStore.delete("refreshToken");

  return ok({});
}
