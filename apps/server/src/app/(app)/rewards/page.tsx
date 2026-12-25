import Link from "next/link";
import { Settings } from "lucide-react";
import { eq } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { rewards, familyMembers } from "@/lib/db/schema";
import { getBalance } from "@/lib/chores/getBalance";
import { RewardsView } from "./rewards-view";
import { PageBody } from "@/components/page-body";
import { PageHeader } from "@/components/page-header";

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
      <PageHeader
        title="Rewards"
        description="Everyone's balance, and what it can buy. Cashing out needs the household PIN."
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
