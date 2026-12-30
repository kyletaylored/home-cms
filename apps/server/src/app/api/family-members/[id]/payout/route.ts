import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { CreatePayoutRequestSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { checkKidsModePin, pinAttemptKey, pinLockedResponse } from "@/lib/auth/kids-pin";
import { db } from "@/lib/db/client";
import { familyMembers, bankTransactions } from "@/lib/db/schema";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

// Records a manual bank transaction — the offline-cash-payout case ("hand
// the kid $20, then zero out their currency balance") and admin
// corrections. PIN-gated like redemption, for the same reason: this is the
// spend side of the bank, not the earn side.
export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const member = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.id, params.id),
  });
  if (!member) return err(ErrorCodes.NOT_FOUND, "Family member not found", 404);

  const body = await request.json().catch(() => null);
  const parsed = CreatePayoutRequestSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }
  if (parsed.data.memberId !== params.id) {
    return err(ErrorCodes.VALIDATION_ERROR, "memberId does not match the route", 400);
  }

  const pinCheck = await checkKidsModePin(parsed.data.pin, pinAttemptKey(authResult.user.id, request.headers));
  if (pinCheck.status === "locked") return pinLockedResponse(pinCheck.retryAfterSeconds);
  if (pinCheck.status !== "ok") return err(ErrorCodes.FORBIDDEN, "Incorrect PIN", 403);

  const recordedByMember = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.userId, authResult.user.id),
  });

  const values = {
    id: randomUUID(),
    memberId: member.id,
    currency: parsed.data.currency,
    amount: parsed.data.amount,
    transactionType: parsed.data.amount < 0 ? ("payout" as const) : ("adjustment" as const),
    rewardId: null,
    note: parsed.data.note ?? null,
    recordedByMemberId: recordedByMember?.id ?? null,
  };
  // Single-household app: every member's balance belongs to the one household, and the Kids Mode PIN (checked above) is
  // the gate for changing it, not a per-user filter. A child's login can't call this at all (child-calls.ts).
  // no-dd-sa:datadog/typescript-accesscontrol
  const [transaction] = await db.insert(bankTransactions).values(values).returning();

  return ok(transaction, 201);
}
