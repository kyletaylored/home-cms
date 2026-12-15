import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { users, familyMembers } from "@/lib/db/schema";
import { UsersTable } from "./users-table";

export default async function UsersPage() {
  const currentUser = await requireUser();
  if (!hasRole(currentUser, "admin")) redirect("/planner");

  const allUsers = await db.select().from(users);
  const allMembers = await db.select().from(familyMembers);
  const loginlessMembers = allMembers.filter((m) => !m.userId);

  const usersWithMember = allUsers.map(({ passwordHash: _passwordHash, googleRefreshToken: _googleRefreshToken, ...user }) => ({
    ...user,
    familyMember: allMembers.find((m) => m.userId === user.id) ?? null,
  }));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Users</h1>
        <p className="text-sm text-muted-foreground">
          Manage logins and roles. Admins have full system access; family managers can manage
          recipes and family members; household members can plan, rate, and pick meals.
        </p>
      </div>
      <UsersTable
        users={usersWithMember}
        loginlessMembers={loginlessMembers.map((m) => ({ id: m.id, name: m.name }))}
        currentUserId={currentUser.id}
      />
    </div>
  );
}
