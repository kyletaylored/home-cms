import Link from "next/link";
import { eq, desc } from "drizzle-orm";
import { Images } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { familyMembers, choreCompletions, chores, bankTransactions, rewards } from "@/lib/db/schema";
import { getMemberAvoidances, listIngredientGroupsWithCounts } from "@/lib/recipes/avoidances";
import { getBalance } from "@/lib/chores/getBalance";
import { FamilyView } from "./family-view";
import { PageBody } from "@/components/page-body";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";

export default async function FamilyPage() {
  const user = await requireUser();
  const isAdmin = hasRole(user, "admin");
  const canManage = hasRole(user, "family_manager");

  const [members, ingredientGroups] = await Promise.all([
    db.select().from(familyMembers),
    listIngredientGroupsWithCounts(),
  ]);
  const membersWithAvoidances = await Promise.all(
    members.map(async (member) => ({
      ...member,
      avoidances: await getMemberAvoidances(member.id),
    })),
  );

  const balances = await Promise.all(members.map((m) => getBalance(m.id)));

  const activeRewards = await db.select().from(rewards).where(eq(rewards.active, 1));
  const cheapestPointsReward = activeRewards
    .filter((r) => r.costType === "points")
    .sort((a, b) => a.cost - b.cost)[0];

  const [completions, transactions] = await Promise.all([
    db
      .select({
        id: choreCompletions.id,
        memberId: choreCompletions.completedByMemberId,
        choreName: chores.name,
        rewardType: choreCompletions.rewardType,
        rewardAmount: choreCompletions.rewardAmount,
        completedAt: choreCompletions.createdAt,
      })
      .from(choreCompletions)
      .innerJoin(chores, eq(choreCompletions.choreId, chores.id))
      .orderBy(desc(choreCompletions.createdAt))
      .limit(30),
    db
      .select({
        id: bankTransactions.id,
        memberId: bankTransactions.memberId,
        currency: bankTransactions.currency,
        amount: bankTransactions.amount,
        transactionType: bankTransactions.transactionType,
        rewardId: bankTransactions.rewardId,
        note: bankTransactions.note,
        createdAt: bankTransactions.createdAt,
      })
      .from(bankTransactions)
      .orderBy(desc(bankTransactions.createdAt))
      .limit(30),
  ]);

  const history = [
    ...completions.map((c) => ({
      id: `earn-${c.id}`,
      kind: "earned" as const,
      memberId: c.memberId,
      description: c.choreName,
      amount: c.rewardAmount ?? 0,
      currency: c.rewardType,
      at: c.completedAt ?? "",
    })),
    ...transactions.map((t) => ({
      id: `txn-${t.id}`,
      kind: t.transactionType === "redemption" ? ("redeemed" as const) : ("payout" as const),
      memberId: t.memberId,
      description:
        t.transactionType === "redemption"
          ? (activeRewards.find((r) => r.id === t.rewardId)?.name ?? "Redeemed reward")
          : (t.note ?? "Cash payout"),
      amount: t.amount,
      currency: t.currency,
      at: t.createdAt ?? "",
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <PageBody>
      <PageHeader
        title="Family"
        description="Manage who's in your household, and everyone's chore balance."
        actions={
          <Button asChild variant="outline" size="lg">
            <Link href="/family/photos">
              <Images className="h-4 w-4" />
              Photos
            </Link>
          </Button>
        }
      />
      <FamilyView
        members={membersWithAvoidances}
        ingredientGroups={ingredientGroups}
        canManageLogins={isAdmin}
        canManage={canManage}
        balances={balances}
        nextRewardCost={cheapestPointsReward?.cost ?? null}
        history={history}
      />
    </PageBody>
  );
}
