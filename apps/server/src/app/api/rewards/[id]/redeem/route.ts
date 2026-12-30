import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { RedeemRewardRequestSchema } from "@home-cms/shared";
import { childActsForOther } from "@/lib/auth/child-access";
import { requireAuthOrDevice } from "@/lib/auth/middleware";
import { checkKidsModePin, pinAttemptKey, pinLockedResponse } from "@/lib/auth/kids-pin";
import { db } from "@/lib/db/client";
import { rewards, familyMembers, bankTransactions } from "@/lib/db/schema";
import { getBalance } from "@/lib/chores/getBalance";
import { withBalanceLock } from "@/lib/chores/balance-lock";
import { emitNotification } from "@/lib/notifications/emit";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

// Cashing out is always PIN-gated — even a points-only reward still needs a
// parent to actually hand over the treat/movie night, so the shared kiosk
// session alone isn't enough (unlike marking a chore complete).
export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  const parsed = RedeemRewardRequestSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  // A kitchen screen counts wrong PINs under its id alone: the address in the headers can be forged, and changing it
  // would lock the PIN for the whole household. Nobody is recorded as having approved.
  const user = authResult.kind === "user" ? authResult.user : null;
  if (user && (await childActsForOther(user, parsed.data.memberId))) {
    return err(ErrorCodes.FORBIDDEN, "You can only redeem your own rewards", 403);
  }
  const attemptKey =
    authResult.kind === "user" ? pinAttemptKey(authResult.user.id, request.headers) : `screen:${authResult.device.id}`;
  const pinCheck = await checkKidsModePin(parsed.data.pin, attemptKey);
  if (pinCheck.status === "locked") return pinLockedResponse(pinCheck.retryAfterSeconds);
  if (pinCheck.status !== "ok") return err(ErrorCodes.FORBIDDEN, "Incorrect PIN", 403);

  const reward = await db.query.rewards.findFirst({ where: eq(rewards.id, params.id) });
  if (!reward) return err(ErrorCodes.NOT_FOUND, "Reward not found", 404);
  if (!reward.active) return err(ErrorCodes.VALIDATION_ERROR, "This reward is retired", 400);

  const member = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.id, parsed.data.memberId),
  });
  if (!member) return err(ErrorCodes.NOT_FOUND, "Family member not found", 404);

  const recordedByMember = user
    ? await db.query.familyMembers.findFirst({ where: eq(familyMembers.userId, user.id) })
    : undefined;

  // Check and spend under one lock per member, so two redemptions sent at once can't both pass the check.
  const transaction = await withBalanceLock(member.id, async () => {
    const balance = await getBalance(member.id);
    const available = reward.costType === "points" ? balance.points : balance.currencyCents;
    if (available < reward.cost) return null;

    const values = {
      id: randomUUID(),
      memberId: member.id,
      currency: reward.costType,
      amount: -reward.cost,
      transactionType: "redemption" as const,
      rewardId: reward.id,
      note: null,
      recordedByMemberId: recordedByMember?.id ?? null,
    };
    // Single-household app: every member's balance belongs to the one household, and the Kids Mode PIN
    // (checked above, before any lookup) is the gate for spending it, not a per-user filter.
    // no-dd-sa:datadog/typescript-accesscontrol
    const [row] = await db.insert(bankTransactions).values(values).returning();
    return row!;
  });
  if (!transaction) {
    return err(ErrorCodes.VALIDATION_ERROR, "Not enough balance for this reward", 400);
  }

  await emitNotification({
    memberId: member.id,
    type: "reward_redeemed",
    title: `You redeemed "${reward.name}"`,
    linkHref: "/rewards",
    sourceType: "bank_transaction",
    sourceId: transaction.id,
  });

  return ok(transaction, 201);
}
