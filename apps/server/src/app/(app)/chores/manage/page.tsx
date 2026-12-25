import { redirect } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { chores, choreAssignments, familyMembers } from "@/lib/db/schema";
import { sortAssignmentsByTurnOrder } from "@/lib/chores/rotation";
import { ManageChoresSection } from "./manage-chores-section";
import { PageHeader } from "@/components/page-header";
import { PageBody } from "@/components/page-body";

export default async function ManageChoresPage() {
  const user = await requireUser();
  if (!hasRole(user, "family_manager")) redirect("/chores");

  const [allChores, allMembers] = await Promise.all([
    db.select().from(chores),
    db.select().from(familyMembers),
  ]);
  const choreIds = allChores.map((c) => c.id);
  const assignments = choreIds.length
    ? await db.select().from(choreAssignments).where(inArray(choreAssignments.choreId, choreIds))
    : [];

  const choresWithAssignments = allChores.map((chore) => ({
    ...chore,
    assignments: sortAssignmentsByTurnOrder(assignments.filter((a) => a.choreId === chore.id)).map(
      (a) => ({
        ...a,
        recurrenceDays: a.recurrenceDays ? (JSON.parse(a.recurrenceDays) as number[]) : null,
      }),
    ),
  }));

  return (
    <PageBody width="reading">
      <PageHeader
        title="Manage chores"
        description="Create chores, set what they pay, and decide who does them and how often."
        parent={{ href: "/chores", label: "Chores" }}
      />
      <ManageChoresSection chores={choresWithAssignments} members={allMembers} />
    </PageBody>
  );
}
