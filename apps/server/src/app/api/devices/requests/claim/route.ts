import { type NextRequest } from "next/server";
import { ClaimDeviceRequestSchema } from "@home-cms/shared";
import { becomeScreen } from "@/lib/auth/become-screen";
import { claimPairRequest } from "@/lib/auth/pair-requests";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

// Public: the tablet asks this every few seconds, with the secret that only it has, until a parent approves it.
export async function POST(request: NextRequest) {
  const parsed = ClaimDeviceRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return err(ErrorCodes.VALIDATION_ERROR, "Send the secret from the request", 400);

  const claimed = claimPairRequest(parsed.data.secret);
  if (claimed === "waiting") return ok({ status: "waiting" });
  if (!claimed) return err(ErrorCodes.UNAUTHORIZED, "This code has expired. Show a new one", 401);

  const response = ok({ status: "paired" });
  await becomeScreen(request, response, claimed.deviceToken);
  return response;
}
