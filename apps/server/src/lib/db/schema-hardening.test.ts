import { randomUUID } from "node:crypto";
import { describe, it, expect } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  ingredientCatalog,
  ingredientGroups,
  ingredientGroupMemberships,
  memberAvoidances,
  chores,
  calendarEvents,
  calendarViewPreferences,
  familyMembers,
  dashboardWidgetDefinitions,
  dashboardLayouts,
  dashboardLayoutWidgets,
  notifications,
  notificationPreferences,
  uiPreferences,
  shoppingListChecks,
} from "@/lib/db/schema";
import { createCatalogItem, createRecipe, addIngredient, createFamilyMember } from "@/test/fixtures";

describe("ingredients.catalogId onDelete restrict", () => {
  it("blocks deleting a catalog item still referenced by an ingredient", async () => {
    const catalogId = await createCatalogItem(`Flour ${randomUUID().slice(0, 8)}`);
    const recipeId = await createRecipe();
    await addIngredient(recipeId, catalogId, "2 cups");

    await expect(db.delete(ingredientCatalog).where(eq(ingredientCatalog.id, catalogId))).rejects.toThrow();
  });

  it("allows deleting a catalog item with no referencing ingredient", async () => {
    const catalogId = await createCatalogItem(`Unused Spice ${randomUUID().slice(0, 8)}`);

    await expect(
      db.delete(ingredientCatalog).where(eq(ingredientCatalog.id, catalogId)),
    ).resolves.not.toThrow();
  });
});

describe("chores reward-value CHECK constraint", () => {
  it("rejects a chore with both pointsValue and currencyValueCents null", async () => {
    await expect(
      db.insert(chores).values({
        id: randomUUID(),
        name: "Invalid chore",
        pointsValue: null,
        currencyValueCents: null,
      }),
    ).rejects.toThrow();
  });

  it("allows a chore with only pointsValue set", async () => {
    await expect(
      db.insert(chores).values({
        id: randomUUID(),
        name: "Points-only chore",
        pointsValue: 10,
        currencyValueCents: null,
      }),
    ).resolves.not.toThrow();
  });

  it("allows a chore with only currencyValueCents set", async () => {
    await expect(
      db.insert(chores).values({
        id: randomUUID(),
        name: "Currency-only chore",
        pointsValue: null,
        currencyValueCents: 50,
      }),
    ).resolves.not.toThrow();
  });
});

describe("calendar_events.assignedMemberId onDelete set null", () => {
  it("nulls assignedMemberId when the referenced family member is deleted", async () => {
    const memberId = await createFamilyMember(`Member ${randomUUID().slice(0, 8)}`);
    const eventId = randomUUID();
    await db.insert(calendarEvents).values({
      id: eventId,
      title: "School play",
      startAt: "2026-01-01T18:00:00",
      endAt: "2026-01-01T19:00:00",
      assignedMemberId: memberId,
    });

    await db.delete(familyMembers).where(eq(familyMembers.id, memberId));

    const event = await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.id, eventId) });
    expect(event?.assignedMemberId).toBeNull();
  });
});

describe("calendar_view_preferences.memberId onDelete cascade", () => {
  it("deletes the preference row when the referenced family member is deleted", async () => {
    const memberId = await createFamilyMember(`Member ${randomUUID().slice(0, 8)}`);
    const preferenceId = randomUUID();
    await db.insert(calendarViewPreferences).values({ id: preferenceId, memberId, defaultView: "month" });

    await db.delete(familyMembers).where(eq(familyMembers.id, memberId));

    const preference = await db.query.calendarViewPreferences.findFirst({
      where: eq(calendarViewPreferences.id, preferenceId),
    });
    expect(preference).toBeUndefined();
  });
});

describe("dashboard_layouts cascade chain", () => {
  it("deletes a layout and its widget rows when the referenced family member is deleted", async () => {
    const widgetDefId = `test_widget_${randomUUID().slice(0, 8)}`;
    await db.insert(dashboardWidgetDefinitions).values({ id: widgetDefId, label: "Test Widget" });

    const memberId = await createFamilyMember(`Member ${randomUUID().slice(0, 8)}`);
    const layoutId = randomUUID();
    await db.insert(dashboardLayouts).values({ id: layoutId, memberId, name: "default" });
    const layoutWidgetId = randomUUID();
    await db.insert(dashboardLayoutWidgets).values({
      id: layoutWidgetId,
      layoutId,
      widgetDefinitionId: widgetDefId,
      sortOrder: 0,
    });

    await db.delete(familyMembers).where(eq(familyMembers.id, memberId));

    const layout = await db.query.dashboardLayouts.findFirst({ where: eq(dashboardLayouts.id, layoutId) });
    const layoutWidget = await db.query.dashboardLayoutWidgets.findFirst({
      where: eq(dashboardLayoutWidgets.id, layoutWidgetId),
    });
    expect(layout).toBeUndefined();
    expect(layoutWidget).toBeUndefined();
  });
});

describe("notifications.memberId onDelete cascade", () => {
  it("deletes a notification when the referenced family member is deleted", async () => {
    const memberId = await createFamilyMember(`Member ${randomUUID().slice(0, 8)}`);
    const notificationId = randomUUID();
    await db.insert(notifications).values({
      id: notificationId,
      memberId,
      type: "chore_completed",
      title: "Test notification",
    });

    await db.delete(familyMembers).where(eq(familyMembers.id, memberId));

    const notification = await db.query.notifications.findFirst({
      where: eq(notifications.id, notificationId),
    });
    expect(notification).toBeUndefined();
  });
});

describe("notification_preferences.memberId onDelete cascade", () => {
  it("deletes the choices when the referenced family member is deleted", async () => {
    const memberId = await createFamilyMember(`Member ${randomUUID().slice(0, 8)}`);
    await db.insert(notificationPreferences).values({ memberId, type: "task_due", enabled: 0 });
    await db.delete(familyMembers).where(eq(familyMembers.id, memberId));
    expect(await db.select().from(notificationPreferences).where(eq(notificationPreferences.memberId, memberId))).toEqual([]);
  });
});

describe("ui_preferences.memberId onDelete cascade", () => {
  it("deletes the preference row when the referenced family member is deleted", async () => {
    const memberId = await createFamilyMember(`Member ${randomUUID().slice(0, 8)}`);
    await db.insert(uiPreferences).values({ memberId, navOrientation: "horizontal" });

    await db.delete(familyMembers).where(eq(familyMembers.id, memberId));

    const pref = await db.query.uiPreferences.findFirst({ where: eq(uiPreferences.memberId, memberId) });
    expect(pref).toBeUndefined();
  });
});

describe("ingredient_groups, memberships, and member_avoidances constraints", () => {
  it("cascades deleting a catalog item or group from ingredient_group_memberships", async () => {
    const catalogId = await createCatalogItem(`Group Test Item ${randomUUID().slice(0, 8)}`);
    const groupId = randomUUID();
    await db.insert(ingredientGroups).values({
      id: groupId,
      slug: `test-group-${randomUUID().slice(0, 8)}`,
      name: "Test Group",
      isAllergen: 0,
      isBuiltin: 0,
      sortOrder: 99,
    });
    await db.insert(ingredientGroupMemberships).values({ catalogId, groupId });

    await db.delete(ingredientCatalog).where(eq(ingredientCatalog.id, catalogId));
    const afterCatalogDelete = await db
      .select()
      .from(ingredientGroupMemberships)
      .where(eq(ingredientGroupMemberships.groupId, groupId));
    expect(afterCatalogDelete).toHaveLength(0);

    const catalogId2 = await createCatalogItem(`Group Test Item 2 ${randomUUID().slice(0, 8)}`);
    await db.insert(ingredientGroupMemberships).values({ catalogId: catalogId2, groupId });
    await db.delete(ingredientGroups).where(eq(ingredientGroups.id, groupId));
    const afterGroupDelete = await db
      .select()
      .from(ingredientGroupMemberships)
      .where(eq(ingredientGroupMemberships.catalogId, catalogId2));
    expect(afterGroupDelete).toHaveLength(0);
  });

  it("blocks deleting a catalog item or group referenced by member_avoidances (onDelete restrict)", async () => {
    const memberId = await createFamilyMember(`Allergy Member ${randomUUID().slice(0, 8)}`);
    const catalogId = await createCatalogItem(`Restricted Food ${randomUUID().slice(0, 8)}`);
    const groupId = randomUUID();
    await db.insert(ingredientGroups).values({
      id: groupId,
      slug: `restricted-group-${randomUUID().slice(0, 8)}`,
      name: "Restricted Group",
      isAllergen: 1,
      isBuiltin: 0,
      sortOrder: 99,
    });

    await db.insert(memberAvoidances).values({
      id: randomUUID(),
      memberId,
      catalogId,
      groupId: null,
      avoidanceValue: "Restricted Food",
      severity: "avoid",
    });
    await db.insert(memberAvoidances).values({
      id: randomUUID(),
      memberId,
      catalogId: null,
      groupId,
      avoidanceValue: "Restricted Group",
      severity: "avoid",
    });

    await expect(db.delete(ingredientCatalog).where(eq(ingredientCatalog.id, catalogId))).rejects.toThrow();
    await expect(db.delete(ingredientGroups).where(eq(ingredientGroups.id, groupId))).rejects.toThrow();

    // Deleting the family member cascades and frees the restrictions.
    await db.delete(familyMembers).where(eq(familyMembers.id, memberId));
    const remaining = await db.select().from(memberAvoidances).where(eq(memberAvoidances.memberId, memberId));
    expect(remaining).toHaveLength(0);
    await expect(db.delete(ingredientCatalog).where(eq(ingredientCatalog.id, catalogId))).resolves.not.toThrow();
    await expect(db.delete(ingredientGroups).where(eq(ingredientGroups.id, groupId))).resolves.not.toThrow();
  });

  it("enforces CHECK constraint preventing both catalogId and groupId on the same avoidance row", async () => {
    const memberId = await createFamilyMember(`Check Member ${randomUUID().slice(0, 8)}`);
    const catalogId = await createCatalogItem(`Check Food ${randomUUID().slice(0, 8)}`);
    const groupId = randomUUID();
    await db.insert(ingredientGroups).values({
      id: groupId,
      slug: `check-group-${randomUUID().slice(0, 8)}`,
      name: "Check Group",
      isAllergen: 0,
      isBuiltin: 0,
      sortOrder: 99,
    });

    await expect(
      db.insert(memberAvoidances).values({
        id: randomUUID(),
        memberId,
        catalogId,
        groupId,
        avoidanceValue: "Invalid Both",
        severity: "avoid",
      }),
    ).rejects.toThrow();
  });

  it("enforces partial unique indexes on (memberId, catalogId) and (memberId, groupId)", async () => {
    const memberId = await createFamilyMember(`Unique Member ${randomUUID().slice(0, 8)}`);
    const catalogId = await createCatalogItem(`Unique Food ${randomUUID().slice(0, 8)}`);

    await db.insert(memberAvoidances).values({
      id: randomUUID(),
      memberId,
      catalogId,
      groupId: null,
      avoidanceValue: "Unique Food",
      severity: "avoid",
    });

    await expect(
      db.insert(memberAvoidances).values({
        id: randomUUID(),
        memberId,
        catalogId,
        groupId: null,
        avoidanceValue: "Unique Food",
        severity: "dislike",
      }),
    ).rejects.toThrow();

    // Multiple unmatched legacy rows (both null) are still allowed.
    await expect(
      db.insert(memberAvoidances).values([
        {
          id: randomUUID(),
          memberId,
          catalogId: null,
          groupId: null,
          avoidanceValue: "Legacy A",
          severity: "avoid",
        },
        {
          id: randomUUID(),
          memberId,
          catalogId: null,
          groupId: null,
          avoidanceValue: "Legacy B",
          severity: "avoid",
        },
      ]),
    ).resolves.not.toThrow();
  });
});

describe("shopping_list_checks constraints and cascades", () => {
  it("cascades deleting an unused catalog item from shopping_list_checks", async () => {
    const catalogId = await createCatalogItem(`Tick Cascade ${randomUUID().slice(0, 8)}`);
    const checkId = randomUUID();
    await db.insert(shoppingListChecks).values({
      id: checkId,
      weekStart: "2026-03-02",
      catalogId,
    });

    await db.delete(ingredientCatalog).where(eq(ingredientCatalog.id, catalogId));

    const remaining = await db.query.shoppingListChecks.findFirst({
      where: eq(shoppingListChecks.id, checkId),
    });
    expect(remaining).toBeUndefined();
  });

  it("nulls checkedByMemberId while preserving the tick when the family member is deleted", async () => {
    const memberId = await createFamilyMember(`Shopper ${randomUUID().slice(0, 8)}`);
    const catalogId = await createCatalogItem(`Tick Keep ${randomUUID().slice(0, 8)}`);
    const checkId = randomUUID();
    await db.insert(shoppingListChecks).values({
      id: checkId,
      weekStart: "2026-03-09",
      catalogId,
      checkedByMemberId: memberId,
    });

    await db.delete(familyMembers).where(eq(familyMembers.id, memberId));

    const row = await db.query.shoppingListChecks.findFirst({
      where: eq(shoppingListChecks.id, checkId),
    });
    expect(row).toBeDefined();
    expect(row?.checkedByMemberId).toBeNull();
  });

  it("enforces unique (weekStart, catalogId) pairs", async () => {
    const catalogId = await createCatalogItem(`Tick Unique ${randomUUID().slice(0, 8)}`);
    await db.insert(shoppingListChecks).values({
      id: randomUUID(),
      weekStart: "2026-03-16",
      catalogId,
    });

    await expect(
      db.insert(shoppingListChecks).values({
        id: randomUUID(),
        weekStart: "2026-03-16",
        catalogId,
      }),
    ).rejects.toThrow();

    // Same item in a different week is allowed.
    await expect(
      db.insert(shoppingListChecks).values({
        id: randomUUID(),
        weekStart: "2026-03-23",
        catalogId,
      }),
    ).resolves.not.toThrow();
  });
});
