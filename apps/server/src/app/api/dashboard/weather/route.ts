import { type NextRequest } from "next/server";
import { requireAuthOrDevice } from "@/lib/auth/middleware";
import { getForecast } from "@/lib/weather/getForecast";
import { ok } from "@/lib/api/response";

export async function GET(request: NextRequest) {
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const forecast = await getForecast();
  return ok(forecast); // null when no household location is set yet
}
