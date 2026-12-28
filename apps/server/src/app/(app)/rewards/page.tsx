import Link from "next/link";
import { Settings } from "lucide-react";
import { eq } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { requireUserOrDevice } from "@/lib/auth/session";
import { hasRole, isChild } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { rewards, familyMembers } from "@/lib/db/schema";
import { getBalance } from "@/lib/chores/getBalance";
import { RewardsView } from "./rewards-view";
import { PageBody } from "@/components/page-body";
import { PageHeader } from "@/components/page-header";

export default async function RewardsPage() {
  const actor = await requireUserOrDevice();
  const canManage = actor.kind === "user" && hasRole(actor.user, "family_manager");

  const childUserId = actor.kind === "user" && isChild(actor.user) ? actor.user.id : null;

  const [activeRewards, members] = await Promise.all([
    db.select().from(rewards).where(eq(rewards.active, 1)),
    db.query.familyMembers.findMany({
      columns: { id: true, name: true, avatarColor: true, isKid: true },
      where: childUserId ? eq(familyMembers.userId, childUserId) : undefined,
    }),
  ]);
  const balances = await Promise.all(members.map((m) => getBalance(m.id)));

  return (
    <PageBody>
      <PageHeader
        title="Rewards"
        description={`${childUserId ? "Your" : "Everyone's"} balance, and what it can buy. Cashing out needs the household PIN.`}
        actions={
          canManage ? (
            <Button variant="outline" size="sm" asChild>
              <Link href="/rewards/manage">
                <Settings className="h-4 w-4" />
                Manage rewards
              </Link>
            </Button>
          ) : undefined
        }
      />
      <RewardsView
        rewards={activeRewards}
        members={members}
        balances={balances}
        canManage={canManage}
      />
    </PageBody>
  );
}
