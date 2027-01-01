import { type NextRequest } from "next/server";
import { startPairRequest } from "@/lib/auth/pair-requests";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

// Public: a new tablet has no login. It only gets a code to show, which a signed-in parent has to approve.
export async function POST(request: NextRequest) {
  const started = startPairRequest(request.headers);
  if (!started) return err(ErrorCodes.RATE_LIMITED, "Too many tablets are asking at once. Try again in 10 minutes", 429);
  return ok(started, 201);
}
