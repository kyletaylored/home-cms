import { type NextRequest } from "next/server";
import { requireAuthOrDevice } from "@/lib/auth/middleware";
import { childActsForOther } from "@/lib/auth/child-access";
import { isChild } from "@/lib/auth/rbac";
import { completeChore } from "@/lib/chores/completeChore";
import { respond } from "@/lib/api/response";

// Self-service, same tier as meal_ratings/kids_picks — the shared household
// session on the kiosk display is enough, no PIN needed to check off a
// chore. Only spending from the bank (redeem/payout) is PIN-gated.
export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  if (authResult.kind === "device") return respond(() => completeChore(params.id, body, { onlyIfOpen: true }), 201);

  const { user } = authResult;
  const byChild = isChild(user);
  return respond(
    () =>
      completeChore(params.id, body, {
        onlyIfOpen: byChild,
        onlyToday: byChild,
        mayCompleteFor: async (memberId) => !(await childActsForOther(user, memberId)),
      }),
    201,
  );
}
