import Link from "next/link";
import { Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { familyMembers } from "@/lib/db/schema";
import { getChoreBoard } from "@/lib/chores/getChoreBoard";
import { ChoresView } from "./chores-view";
import { PageBody } from "@/components/page-body";

export default async function ChoresPage() {
  const user = await requireUser();
  const canManage = hasRole(user, "family_manager");

  const [items, allMembers] = await Promise.all([getChoreBoard(), db.select().from(familyMembers)]);
  const currentMemberId = allMembers.find((m) => m.userId === user.id)?.id ?? null;

  return (
    <PageBody>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Chores</h1>
          <p className="text-sm text-muted-foreground">
            Today&apos;s chores, grouped by who&apos;s doing them.
          </p>
        </div>
        {canManage && (
          <Button variant="outline" size="sm" asChild>
            <Link href="/chores/manage">
              <Settings className="h-4 w-4" />
              Manage chores
            </Link>
          </Button>
        )}
      </div>
      <ChoresView
        items={items}
        members={allMembers}
        currentMemberId={currentMemberId}
        canManage={canManage}
      />
    </PageBody>
  );
}
