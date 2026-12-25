import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { familyMembers, users } from "@/lib/db/schema";
import { signAccessToken } from "@/lib/auth/jwt";
import { createFamilyMember } from "@/test/fixtures";
import { PATCH as UPDATE_MEMBER } from "./route";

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
