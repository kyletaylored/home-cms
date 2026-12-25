import { randomUUID } from "node:crypto";
import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { familyMembers, mealPlans, shoppingListChecks, users } from "@/lib/db/schema";
import { signAccessToken } from "@/lib/auth/jwt";
import {
  addEntry,
  addIngredient,
  createCatalogItem,
  createPlan,
  createRecipe,
} from "@/test/fixtures";
import * as shoppingListRoute from "../route";
import * as checksRoute from "./route";

async function createUserWithToken(options: { withMember?: boolean } = {}) {
  const userId = randomUUID();
  const suffix = userId.slice(0, 8);
  await db.insert(users).values({
    id: userId,
    name: `Shopper ${suffix}`,
    username: `shopper-${suffix}`,
    passwordHash: "not-a-real-hash",
    role: "household_member",
  });
  let memberId: string | null = null;
  if (options.withMember !== false) {
    memberId = randomUUID();
    await db.insert(familyMembers).values({
      id: memberId,
      name: `Member ${suffix}`,
      isKid: 0,
      userId,
    });
  }
  const token = await signAccessToken(userId);
  return { userId, memberId, token };
}

function makePutRequest(body: unknown, token?: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  return new NextRequest("http://localhost/api/shopping-list/checks", {
    method: "PUT",
    headers,
    body: JSON.stringify(body),
  });
}

function makeGetListRequest(weekStart: string, token?: string) {
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  return new NextRequest(
    `http://localhost/api/shopping-list?week_start=${encodeURIComponent(weekStart)}`,
    { method: "GET", headers },
  );
}

describe("PUT /api/shopping-list/checks", () => {
  it("returns 401 without auth", async () => {
    const res = await checksRoute.PUT(
      makePutRequest({
        weekStart: "2026-04-06",
        catalogId: randomUUID(),
        checked: true,
      }),
    );
    expect(res.status).toBe(401);
  });

  it("returns 400 with static error message for invalid payloads", async () => {
    const { token } = await createUserWithToken();
    const invalidBodies = [
      { weekStart: "2026-04-07", catalogId: "abc", checked: true }, // Tuesday, not Monday
      { weekStart: "2026-02-31", catalogId: "abc", checked: true }, // impossible date
      { weekStart: "2026-04-06", catalogId: "", checked: true },
      { weekStart: "2026-04-06", catalogId: "abc", checked: "yes" },
      null,
    ];

    for (const body of invalidBodies) {
      const res = await checksRoute.PUT(makePutRequest(body, token));
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error.code).toBe("VALIDATION_ERROR");
      expect(json.error.message).toBe("Invalid shopping check request");
    }
  });

  it("returns 404 when catalogId does not exist", async () => {
    const { token } = await createUserWithToken();
    const res = await checksRoute.PUT(
      makePutRequest(
        { weekStart: "2026-04-06", catalogId: randomUUID(), checked: true },
        token,
      ),
    );
    expect(res.status).toBe(404);
    const json = await res.json();
    expect(json.error.code).toBe("NOT_FOUND");
  });

  it("persists ticks across GET /api/shopping-list calls from different household users", async () => {
    const weekStart = "2026-04-06";
    const userA = await createUserWithToken();
    const userB = await createUserWithToken();
    const catalogId = await createCatalogItem(`Avocado ${randomUUID().slice(0, 6)}`, "fresh");
    const recipeId = await createRecipe({ name: `Toast ${randomUUID().slice(0, 6)}` });
    await addIngredient(recipeId, catalogId, "2");
    const planId = await createPlan(weekStart);
    await addEntry(planId, recipeId, 0);

    // User A ticks the item.
    const tickRes = await checksRoute.PUT(
      makePutRequest({ weekStart, catalogId, checked: true }, userA.token),
    );
    expect(tickRes.status).toBe(200);
    const tickJson = await tickRes.json();
    expect(tickJson.error).toBeNull();
    expect(tickJson.data).toMatchObject({
      weekStart,
      catalogId,
      checked: true,
      checkedByMemberId: userA.memberId,
    });
    expect(tickJson.data.checkedAt).toBeTruthy();

    // User B (second device) reads the shopping list and sees it ticked.
    const listRes = await shoppingListRoute.GET(makeGetListRequest(weekStart, userB.token));
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    const item = listJson.data.needToBuy.find(
      (i: { catalogId?: string }) => i.catalogId === catalogId,
    );
    expect(item?.checked).toBe(true);
    expect(item?.checkedByMemberId).toBe(userA.memberId);

    // User B ticking the same item again is idempotent and updates attribution.
    const retickRes = await checksRoute.PUT(
      makePutRequest({ weekStart, catalogId, checked: true }, userB.token),
    );
    expect(retickRes.status).toBe(200);
    const retickJson = await retickRes.json();
    expect(retickJson.data.checkedByMemberId).toBe(userB.memberId);

    const rows = await db
      .select()
      .from(shoppingListChecks)
      .where(
        and(
          eq(shoppingListChecks.weekStart, weekStart),
          eq(shoppingListChecks.catalogId, catalogId),
        ),
      );
    expect(rows).toHaveLength(1);

    // Unticking removes the row and is idempotent.
    const untickRes1 = await checksRoute.PUT(
      makePutRequest({ weekStart, catalogId, checked: false }, userA.token),
    );
    expect(untickRes1.status).toBe(200);
    expect((await untickRes1.json()).data).toEqual({
      weekStart,
      catalogId,
      checked: false,
      checkedAt: null,
      checkedByMemberId: null,
    });
    const untickRes2 = await checksRoute.PUT(
      makePutRequest({ weekStart, catalogId, checked: false }, userA.token),
    );
    expect(untickRes2.status).toBe(200);

    const afterListRes = await shoppingListRoute.GET(makeGetListRequest(weekStart, userB.token));
    const afterItem = (await afterListRes.json()).data.needToBuy.find(
      (i: { catalogId?: string }) => i.catalogId === catalogId,
    );
    expect(afterItem?.checked).toBe(false);
  });

  it("allows ticking by a user without a linked family member and never creates a meal plan", async () => {
    const weekStart = "2026-04-20";
    const { token } = await createUserWithToken({ withMember: false });
    const catalogId = await createCatalogItem(`Oats ${randomUUID().slice(0, 6)}`, "staple");

    const res = await checksRoute.PUT(
      makePutRequest({ weekStart, catalogId, checked: true }, token),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.checked).toBe(true);
    expect(json.data.checkedByMemberId).toBeNull();

    const plan = await db.query.mealPlans.findFirst({
      where: eq(mealPlans.weekStart, weekStart),
    });
    expect(plan).toBeUndefined();
  });
});
