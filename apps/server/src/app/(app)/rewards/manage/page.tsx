import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { rewards } from "@/lib/db/schema";
import { ManageRewardsSection } from "./manage-rewards-section";

export default async function ManageRewardsPage() {
  const user = await requireUser();
  if (!hasRole(user, "family_manager")) redirect("/rewards");

  const allRewards = await db.select().from(rewards);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Manage rewards</h1>
        <p className="text-sm text-muted-foreground">
          The catalog of things points or cash can buy.
        </p>
      </div>
      <ManageRewardsSection rewards={allRewards} />
    </div>
  );
}
