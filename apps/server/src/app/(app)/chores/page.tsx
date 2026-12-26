import Link from "next/link";
import { Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireUserOrDevice } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { familyMembers } from "@/lib/db/schema";
import { getChoreBoard } from "@/lib/chores/getChoreBoard";
import { ChoresView } from "./chores-view";
import { PageBody } from "@/components/page-body";
import { PageHeader } from "@/components/page-header";

export default async function ChoresPage() {
  const actor = await requireUserOrDevice();
  const canManage = actor.kind === "user" && hasRole(actor.user, "family_manager");

  const [items, allMembers] = await Promise.all([getChoreBoard(), db.select().from(familyMembers)]);
  const currentMemberId =
    actor.kind === "user" ? (allMembers.find((m) => m.userId === actor.user.id)?.id ?? null) : null;

  return (
    <PageBody>
      <PageHeader
        title="Chores"
        description="Today's chores, grouped by who's doing them."
        actions={
          canManage ? (
            <Button variant="outline" size="sm" asChild>
              <Link href="/chores/manage">
                <Settings className="h-4 w-4" />
                Manage chores
              </Link>
            </Button>
          ) : undefined
        }
      />
      <ChoresView
        items={items}
        members={allMembers.map((m) => ({
          id: m.id,
          name: m.name,
          avatarColor: m.avatarColor,
          hasLogin: m.userId !== null,
        }))}
        currentMemberId={currentMemberId}
        canManage={canManage}
      />
    </PageBody>
  );
}
