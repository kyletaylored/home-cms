import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, count, desc, eq, isNull, not, or } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import {
  ASSISTANT_PERMISSIONS,
  type AssistantAction,
  type AssistantPermission,
  type McpConnection,
} from "@home-cms/shared";
import { hasRole, type Role } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { assistantActions, familyMembers, mcpConnections, users } from "@/lib/db/schema";

const LAST_USED_THROTTLE_MS = 60 * 1000;
const MAX_SUMMARY_LENGTH = 300;

/** Marks the secret as ours, so a secret scanner or a person can tell what a leaked one opens. */
export const CONNECTION_SECRET_PREFIX = "hcms_";

/** Where the REST API asks for more than being signed in, so does the assistant. Kept equal to the routes' requireRole. */
const PERMISSION_MIN_ROLE: Partial<Record<AssistantPermission, Role>> = {
  "recipes:write": "family_manager",
};

type Db = Pick<typeof db, "update">;

export function hashConnectionSecret(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

/** In a fixed order, without repeats or unknown values. Being able to change an area includes seeing it. */
export function normalizePermissions(permissions: readonly string[]): AssistantPermission[] {
  const wanted = new Set(permissions);
  for (const permission of permissions) {
    if (permission.endsWith(":write")) wanted.add(permission.replace(":write", ":read"));
  }
  return ASSISTANT_PERMISSIONS.filter((permission) => wanted.has(permission));
}

function parsePermissions(json: string): AssistantPermission[] {
  try {
    const parsed: unknown = JSON.parse(json);
    return Array.isArray(parsed) ? normalizePermissions(parsed.filter((p) => typeof p === "string")) : [];
  } catch {
    return [];
  }
}

/** What is left of a connection's permissions under its member's role today. */
export function capToRole(permissions: AssistantPermission[], role: string): AssistantPermission[] {
  return permissions.filter((permission) => hasRole({ role }, PERMISSION_MIN_ROLE[permission] ?? "household_member"));
}

const creators = alias(familyMembers, "creators");

/** Connections that still work, newest first. */
export async function listConnections(id?: string): Promise<McpConnection[]> {
  const rows = await db
    .select({
      connection: mcpConnections,
      memberName: familyMembers.name,
      role: users.role,
      createdByName: creators.name,
    })
    .from(mcpConnections)
    .innerJoin(familyMembers, eq(mcpConnections.memberId, familyMembers.id))
    .innerJoin(users, eq(familyMembers.userId, users.id))
    .leftJoin(creators, eq(mcpConnections.createdByMemberId, creators.id))
    .where(and(isNull(mcpConnections.revokedAt), id === undefined ? undefined : eq(mcpConnections.id, id)))
    .orderBy(desc(mcpConnections.createdAt));

  return rows.map(({ connection, memberName, role, createdByName }) => {
    const permissions = parsePermissions(connection.permissions);
    return {
      id: connection.id,
      name: connection.name,
      memberId: connection.memberId,
      memberName,
      permissions,
      effectivePermissions: capToRole(permissions, role),
      createdByMemberId: connection.createdByMemberId,
      createdByName,
      lastUsedAt: connection.lastUsedAt,
      createdAt: connection.createdAt,
    };
  });
}

export async function getConnection(id: string): Promise<McpConnection | null> {
  return (await listConnections(id))[0] ?? null;
}

/** The secret is returned here and nowhere else. */
export async function createConnection(input: {
  name: string;
  memberId: string;
  permissions: AssistantPermission[];
  createdByMemberId: string | null;
}): Promise<{ connection: McpConnection; secret: string }> {
  const id = randomUUID();
  const secret = CONNECTION_SECRET_PREFIX + randomBytes(32).toString("base64url");
  await db.insert(mcpConnections).values({
    id,
    memberId: input.memberId,
    createdByMemberId: input.createdByMemberId,
    name: input.name,
    permissions: JSON.stringify(normalizePermissions(input.permissions)),
    tokenHash: hashConnectionSecret(secret),
    createdAt: new Date().toISOString(),
  });
  return { connection: (await getConnection(id))!, secret };
}

export async function updateConnection(
  id: string,
  changes: { name?: string; permissions?: AssistantPermission[] },
): Promise<McpConnection | null> {
  await db
    .update(mcpConnections)
    .set({
      name: changes.name,
      permissions: changes.permissions && JSON.stringify(normalizePermissions(changes.permissions)),
    })
    .where(and(eq(mcpConnections.id, id), isNull(mcpConnections.revokedAt)));
  return getConnection(id);
}

/** Ends the assistant's access at once: the secret is looked up on every request. */
export function revokeConnection(id: string): boolean {
  return (
    db
      .update(mcpConnections)
      .set({ revokedAt: new Date().toISOString(), tokenHash: null })
      .where(and(eq(mcpConnections.id, id), isNull(mcpConnections.revokedAt)))
      .run().changes > 0
  );
}

/**
 * Ends every connection a person could still hold the secret of: the ones that act as them, and the ones they made for
 * someone else. For when their login is removed or its password is reset. "made-for-others" leaves their own, whose
 * rights already follow their role; that is for when their role is lowered.
 */
export function revokeConnectionsOfMember(
  memberId: string,
  which: "all" | "made-for-others" = "all",
  tx: Db = db,
): void {
  const own = eq(mcpConnections.memberId, memberId);
  const madeByThem = eq(mcpConnections.createdByMemberId, memberId);
  tx.update(mcpConnections)
    .set({ revokedAt: new Date().toISOString(), tokenHash: null })
    .where(and(which === "all" ? or(own, madeByThem) : and(madeByThem, not(own)), isNull(mcpConnections.revokedAt)))
    .run();
}

export interface AssistantSession {
  connectionId: string;
  connectionName: string;
  memberId: string;
  memberName: string;
  userId: string;
  role: string;
  /** Already capped at the member's role. */
  permissions: ReadonlySet<AssistantPermission>;
}

/** Null for a secret that is wrong or was disconnected, and for a member who no longer has a login. */
export async function authenticateConnection(secret: string): Promise<AssistantSession | null> {
  if (!secret.startsWith(CONNECTION_SECRET_PREFIX)) return null;
  const [row] = await db
    .select({ connection: mcpConnections, memberName: familyMembers.name, userId: users.id, role: users.role })
    .from(mcpConnections)
    .innerJoin(familyMembers, eq(mcpConnections.memberId, familyMembers.id))
    .innerJoin(users, eq(familyMembers.userId, users.id))
    .where(and(eq(mcpConnections.tokenHash, hashConnectionSecret(secret)), isNull(mcpConnections.revokedAt)))
    .limit(1);
  // A role below household member may only do what its own list says, which has no assistants in it.
  if (!row || !hasRole(row, "household_member")) return null;

  const { connection, memberName, userId, role } = row;
  if (!connection.lastUsedAt || Date.now() - Date.parse(connection.lastUsedAt) > LAST_USED_THROTTLE_MS) {
    await db
      .update(mcpConnections)
      .set({ lastUsedAt: new Date().toISOString() })
      .where(eq(mcpConnections.id, connection.id));
  }

  return {
    connectionId: connection.id,
    connectionName: connection.name,
    memberId: connection.memberId,
    memberName,
    userId,
    role,
    permissions: new Set(capToRole(parsePermissions(connection.permissions), role)),
  };
}

/** Notes a change an assistant made. `summary` is shown in Settings. */
export async function recordAssistantAction(
  session: Pick<AssistantSession, "connectionId" | "connectionName" | "memberId">,
  tool: string,
  summary: string,
): Promise<void> {
  await db.insert(assistantActions).values({
    id: randomUUID(),
    connectionId: session.connectionId,
    connectionName: session.connectionName,
    memberId: session.memberId,
    tool,
    summary: summary.length > MAX_SUMMARY_LENGTH ? `${summary.slice(0, MAX_SUMMARY_LENGTH - 1)}…` : summary,
    createdAt: new Date().toISOString(),
  });
}

export async function listAssistantActions(
  page: number,
  limit: number,
): Promise<{ items: AssistantAction[]; total: number }> {
  const [rows, [totals]] = await Promise.all([
    db
      .select({ action: assistantActions, memberName: familyMembers.name })
      .from(assistantActions)
      .leftJoin(familyMembers, eq(assistantActions.memberId, familyMembers.id))
      .orderBy(desc(assistantActions.createdAt), desc(assistantActions.id))
      .limit(limit)
      .offset((page - 1) * limit),
    db.select({ total: count() }).from(assistantActions),
  ]);
  return { items: rows.map(({ action, memberName }) => ({ ...action, memberName })), total: totals?.total ?? 0 };
}
