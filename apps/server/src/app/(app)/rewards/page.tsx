import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { rewards, familyMembers } from "@/lib/db/schema";
import { getBalance } from "@/lib/chores/getBalance";
import { RewardsView } from "./rewards-view";
import { PageBody } from "@/components/page-body";

export default async function RewardsPage() {
  const user = await requireUser();
  const canManage = hasRole(user, "family_manager");

  const [activeRewards, members] = await Promise.all([
    db.select().from(rewards).where(eq(rewards.active, 1)),
    db.select().from(familyMembers),
  ]);
  const balances = await Promise.all(members.map((m) => getBalance(m.id)));

  return (
    <PageBody>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Rewards</h1>
        <p className="text-sm text-muted-foreground">
          Everyone&apos;s balance, and what it can buy. Cashing out needs the household PIN.
        </p>
      </div>
      <RewardsView
        rewards={activeRewards}
        members={members}
        balances={balances}
        canManage={canManage}
      />
    </PageBody>
  );
}
