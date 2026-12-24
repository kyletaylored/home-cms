import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { ingredientCatalog, ingredientGroups, memberAvoidances, users } from "@/lib/db/schema";
import { seedCatalog } from "@/lib/db/seed-catalog";
import { signAccessToken } from "@/lib/auth/jwt";
import { createFamilyMember } from "@/test/fixtures";
import { PATCH, DELETE } from "./[avoidanceId]/route";
import { POST as BULK_POST } from "./bulk/route";

let authHeader: string;

beforeAll(async () => {
  await seedCatalog();
  const userId = randomUUID();
  await db.insert(users).values({
    id: userId,
    name: "Manager",
    username: `mgr_${randomUUID().slice(0, 8)}`,
    passwordHash: "x",
    role: "admin",
  });
  const token = await signAccessToken(userId);
  authHeader = `Bearer ${token}`;
});

function jsonReq(url: string, method: string, body?: unknown) {
  return new NextRequest(url, {
    method,
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("avoidances PATCH merge, scoped DELETE, and atomic bulk POST", () => {
  it("never downgrades 'avoid' to 'dislike' and preserves reason when merging duplicate targets", async () => {
    const memberId = await createFamilyMember("Merge Kid", 1);
    const dairy = await db.query.ingredientGroups.findFirst({ where: eq(ingredientGroups.slug, "dairy") });
    expect(dairy).toBeDefined();

    const keepId = randomUUID();
    const legacyId = randomUUID();
    await db.insert(memberAvoidances).values([
      {
        id: keepId,
        memberId,
        groupId: dairy!.id,
        catalogId: null,
        avoidanceValue: "Dairy",
        severity: "avoid",
        reason: "anaphylaxis",
      },
      {
        id: legacyId,
        memberId,
        groupId: null,
        catalogId: null,
        avoidanceValue: "milk stuff",
        severity: "dislike",
        reason: "legacy note",
      },
    ]);

    const res = await PATCH(
      jsonReq(`http://localhost/api/family-members/${memberId}/avoidances/${legacyId}`, "PATCH", {
        groupId: dairy!.id,
        severity: "dislike",
      }),
      { params: Promise.resolve({ id: memberId, avoidanceId: legacyId }) },
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.id).toBe(keepId);
    expect(json.data.severity).toBe("avoid");
    expect(json.data.reason).toBe("anaphylaxis");

    const rows = await db.select().from(memberAvoidances).where(eq(memberAvoidances.memberId, memberId));
    expect(rows).toHaveLength(1);
  });

  it("preserves existing row reason when merging a legacy catalog avoidance with a reason into a dislike row", async () => {
    const memberId = await createFamilyMember("Merge Reason Kid", 1);
    const shrimp = await db.query.ingredientCatalog.findFirst({
      where: eq(ingredientCatalog.nameNormalized, "shrimp"),
    });
    expect(shrimp).toBeDefined();

    const keepId = randomUUID();
    const legacyId = randomUUID();
    await db.insert(memberAvoidances).values([
      {
        id: keepId,
        memberId,
        catalogId: shrimp!.id,
        groupId: null,
        avoidanceValue: "shrimp",
        severity: "dislike",
        reason: null,
      },
      {
        id: legacyId,
        memberId,
        catalogId: null,
        groupId: null,
        avoidanceValue: "shrimp dish",
        severity: "avoid",
        reason: "shellfish allergy",
      },
    ]);

    const res = await PATCH(
      jsonReq(`http://localhost/api/family-members/${memberId}/avoidances/${legacyId}`, "PATCH", {
        catalogId: shrimp!.id,
        severity: "dislike",
      }),
      { params: Promise.resolve({ id: memberId, avoidanceId: legacyId }) },
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.severity).toBe("avoid");
    expect(json.data.reason).toBe("shellfish allergy");
  });

  it("scopes DELETE by memberId so another member's avoidance cannot be deleted", async () => {
    const memberA = await createFamilyMember("Member A", 1);
    const memberB = await createFamilyMember("Member B", 1);
    const avoidanceId = randomUUID();
    await db.insert(memberAvoidances).values({
      id: avoidanceId,
      memberId: memberA,
      avoidanceValue: "celery",
      severity: "dislike",
    });

    const wrongMemberRes = await DELETE(
      jsonReq(`http://localhost/api/family-members/${memberB}/avoidances/${avoidanceId}`, "DELETE"),
      { params: Promise.resolve({ id: memberB, avoidanceId }) },
    );
    expect(wrongMemberRes.status).toBe(404);
    expect(await db.query.memberAvoidances.findFirst({ where: eq(memberAvoidances.id, avoidanceId) })).toBeDefined();

    const rightMemberRes = await DELETE(
      jsonReq(`http://localhost/api/family-members/${memberA}/avoidances/${avoidanceId}`, "DELETE"),
      { params: Promise.resolve({ id: memberA, avoidanceId }) },
    );
    expect(rightMemberRes.status).toBe(200);
    expect(await db.query.memberAvoidances.findFirst({ where: eq(memberAvoidances.id, avoidanceId) })).toBeUndefined();
  });

  it("POST /bulk is atomic: returns 404 and writes nothing if any referenced target is missing", async () => {
    const memberId = await createFamilyMember("Atomic Bulk Kid", 1);
    const dairy = await db.query.ingredientGroups.findFirst({ where: eq(ingredientGroups.slug, "dairy") });
    expect(dairy).toBeDefined();

    const res = await BULK_POST(
      jsonReq(`http://localhost/api/family-members/${memberId}/avoidances/bulk`, "POST", {
        items: [
          { groupId: dairy!.id, severity: "avoid" },
          { groupId: `missing-${randomUUID()}`, severity: "avoid" },
        ],
      }),
      { params: Promise.resolve({ id: memberId }) },
    );
    expect(res.status).toBe(404);
    const rows = await db.select().from(memberAvoidances).where(eq(memberAvoidances.memberId, memberId));
    expect(rows).toHaveLength(0);
  });
});
