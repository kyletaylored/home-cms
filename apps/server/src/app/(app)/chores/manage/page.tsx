import { redirect } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { chores, choreAssignments, familyMembers } from "@/lib/db/schema";
import { ManageChoresSection } from "./manage-chores-section";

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
    assignments: assignments
      .filter((a) => a.choreId === chore.id)
      .map((a) => ({
        ...a,
        recurrenceDays: a.recurrenceDays ? (JSON.parse(a.recurrenceDays) as number[]) : null,
      })),
  }));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Manage chores</h1>
        <p className="text-sm text-muted-foreground">
          Create chores, set what they pay, and decide who does them and how often.
        </p>
      </div>
      <ManageChoresSection chores={choresWithAssignments} members={allMembers} />
    </div>
  );
}
