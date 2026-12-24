import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { rewards } from "@/lib/db/schema";
import { ManageRewardsSection } from "./manage-rewards-section";
import { PageHeader } from "@/components/page-header";
import { PageBody } from "@/components/page-body";

export default async function ManageRewardsPage() {
  const user = await requireUser();
  if (!hasRole(user, "family_manager")) redirect("/rewards");

  const allRewards = await db.select().from(rewards);

  return (
    <PageBody width="reading">
      <PageHeader
        title="Manage rewards"
        description="The catalog of things points or cash can buy."
        parent={{ href: "/rewards", label: "Rewards" }}
      />
      <ManageRewardsSection rewards={allRewards} />
    </PageBody>
  );
}
