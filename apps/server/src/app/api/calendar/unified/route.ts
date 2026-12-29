import { type NextRequest } from "next/server";
import { CalendarRangeSchema } from "@home-cms/shared";
import { requireAuthOrDevice } from "@/lib/auth/middleware";
import { getUnifiedRange } from "@/lib/calendar/getUnifiedRange";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest) {
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const range = CalendarRangeSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!range.success) return err(ErrorCodes.VALIDATION_ERROR, range.error.message, 400);

  return ok(await getUnifiedRange(range.data.start, range.data.end));
}
