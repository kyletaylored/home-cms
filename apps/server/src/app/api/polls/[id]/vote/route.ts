import { type NextRequest } from "next/server";
import { childActsForOther } from "@/lib/auth/child-access";
import { requireAuthOrDevice } from "@/lib/auth/middleware";
import { votePoll } from "@/lib/polls/service";
import { pollViewer } from "@/lib/polls/viewer";
import { respond } from "@/lib/api/response";

// Like ticking a chore: on a shared screen, or in a grown-up's hands, you say who you are. A child's login votes for
// that child only.
export async function PUT(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  if (authResult.kind === "device") return respond(() => votePoll(params.id, body, { viewerId: null }));
  const { user } = authResult;
  return respond(async () =>
    votePoll(params.id, body, {
      viewerId: (await pollViewer(user, request.cookies.get("kiosk_mode")?.value)).memberId,
      mayVoteFor: async (memberId) => !(await childActsForOther(user, memberId)),
    }),
  );
}
