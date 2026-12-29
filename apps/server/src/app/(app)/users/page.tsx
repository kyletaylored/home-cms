import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { users, familyMembers } from "@/lib/db/schema";
import { UsersTable } from "./users-table";
import { PageHeader } from "@/components/page-header";
import { PageBody } from "@/components/page-body";

export default async function UsersPage() {
  const currentUser = await requireUser();
  if (!hasRole(currentUser, "admin")) redirect("/planner");

  const allUsers = await db.select().from(users);
  const allMembers = await db.select().from(familyMembers);
  const loginlessMembers = allMembers.filter((m) => !m.userId);

  const usersWithMember = allUsers.map(({ passwordHash: _passwordHash, googleRefreshToken: _googleRefreshToken, sessionVersion: _sessionVersion, ...user }) => ({
    ...user,
    familyMember: allMembers.find((m) => m.userId === user.id) ?? null,
  }));

  return (
    <PageBody width="reading">
      <PageHeader
        title="Users"
        description="Manage logins and roles. Admins have full system access; family managers can manage recipes and family members, and connect AI assistants; household members can plan, rate, and pick meals; children can tick off their own chores and add to lists."
        parent={{ href: "/settings", label: "Settings" }}
      />
      <UsersTable
        users={usersWithMember}
        loginlessMembers={loginlessMembers.map((m) => ({ id: m.id, name: m.name }))}
        currentUserId={currentUser.id}
      />
    </PageBody>
  );
}
