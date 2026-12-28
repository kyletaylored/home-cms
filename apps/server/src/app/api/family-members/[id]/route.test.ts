import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { familyMembers, users } from "@/lib/db/schema";
import { signAccessToken } from "@/lib/auth/jwt";
import { createFamilyMember } from "@/test/fixtures";
import { DELETE as DELETE_MEMBER, PATCH as UPDATE_MEMBER } from "./route";

let managerAuth: string;

beforeAll(async () => {
  const managerId = randomUUID();
  await db.insert(users).values({
    id: managerId,
    name: "Manager",
    username: `fm_${randomUUID().slice(0, 8)}`,
    passwordHash: "x",
    role: "family_manager",
  });
  managerAuth = `Bearer ${await signAccessToken(managerId)}`;
});

describe("PATCH /api/family-members/[id]", () => {
  it("normalizes an empty string icon to null", async () => {
    const memberId = await createFamilyMember("Icon Clear", 1);
    await db
      .update(familyMembers)
      .set({ icon: "🦊" })
      .where(eq(familyMembers.id, memberId));

    const res = await UPDATE_MEMBER(
      new NextRequest(`http://localhost/api/family-members/${memberId}`, {
        method: "PATCH",
        headers: {
          Authorization: managerAuth,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ icon: "" }),
      }),
      { params: Promise.resolve({ id: memberId }) },
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.icon).toBeNull();

    const row = await db.query.familyMembers.findFirst({
      where: eq(familyMembers.id, memberId),
    });
    expect(row?.icon).toBeNull();
  });
});

describe("DELETE /api/family-members/[id]", () => {
  const remove = (id: string) =>
    DELETE_MEMBER(
      new NextRequest(`http://localhost/api/family-members/${id}`, {
        method: "DELETE",
        headers: { Authorization: managerAuth },
      }),
      { params: Promise.resolve({ id }) },
    );

  it("keeps someone who has a login until the login is gone", async () => {
    const userId = randomUUID();
    await db
      .insert(users)
      .values({ id: userId, name: "Robin", username: `fm_${userId.slice(0, 8)}`, passwordHash: "x", role: "child" });
    const memberId = await createFamilyMember("Robin", 1);
    await db.update(familyMembers).set({ userId }).where(eq(familyMembers.id, memberId));

    const refused = await remove(memberId);
    expect(refused.status).toBe(409);
    expect((await refused.json()).error.message).toMatch(/Robin has a login/);
    expect(await db.query.familyMembers.findFirst({ where: eq(familyMembers.id, memberId) })).toBeTruthy();

    await db.update(familyMembers).set({ userId: null }).where(eq(familyMembers.id, memberId));
    expect((await remove(memberId)).status).toBe(200);
    expect(await db.query.familyMembers.findFirst({ where: eq(familyMembers.id, memberId) })).toBeUndefined();
  });
});
