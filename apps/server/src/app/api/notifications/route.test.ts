import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { currentWeekStart, type NotificationChoice } from "@home-cms/shared";
import { signAccessToken } from "@/lib/auth/jwt";
import { db } from "@/lib/db/client";
import { familyMembers, mealPlanEntries, mealPlans, notificationPreferences, notifications, SETTING_KEYS, settings, tasks, users } from "@/lib/db/schema";
import { runCleanupJob } from "@/lib/jobs/cleanup";
import { emitNotification } from "@/lib/notifications/emit";
import { updateCurrentNotifications } from "@/lib/notifications/current";
import { clearSyncFailed, notifySyncFailed, notifyUpdateAvailable, notifyVersionChange } from "@/lib/notifications/jobs";
import { addEntry, createPlan, createRecipe, setSettingRaw } from "@/test/fixtures";
import { GET } from "./route";
import { POST as markRead } from "./[id]/read/route";
import { GET as getChoices, PUT as putChoice } from "./preferences/route";

type Notification = typeof notifications.$inferSelect;

// A Wednesday, 13:00 in New York.
const NOW = new Date("2026-07-15T17:00:00Z");

async function login(role: string) {
  const [userId, memberId] = [randomUUID(), randomUUID()];
  await db.insert(users).values({ id: userId, name: role, username: `u-${userId}`, passwordHash: "x", role });
  await db.insert(familyMembers).values({ id: memberId, name: role, userId });
  return { memberId, token: await signAccessToken(userId) };
}

const call = (token: string, body?: unknown) =>
  new NextRequest("http://localhost/api/notifications", {
    method: body ? "PUT" : "GET",
    headers: { Authorization: `Bearer ${token}` },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
const list = async (token: string): Promise<Notification[]> => (await (await GET(call(token))).json()).data;
const choices = async (token: string): Promise<NotificationChoice[]> => (await (await getChoices(call(token))).json()).data;
const stored = (memberId: string) => db.select().from(notifications).where(eq(notifications.memberId, memberId));

async function addTask(memberId: string, dueAt: string, title = "Library books") {
  const id = randomUUID();
  await db.insert(tasks).values({ id, title, dueAt, assignedMemberId: memberId });
  return id;
}

let admin: Awaited<ReturnType<typeof login>>;
let manager: typeof admin;

beforeEach(async () => {
  await db.delete(notifications);
  await db.delete(notificationPreferences);
  await db.delete(tasks);
  await db.delete(mealPlanEntries);
  await db.delete(mealPlans);
  await setSettingRaw(SETTING_KEYS.HOUSEHOLD_TIMEZONE, "America/New_York");
  admin = await login("admin");
  manager = await login("family_manager");
});

describe("due tasks", () => {
  it("are listed once, stay read, and go when the task is done", async () => {
    const taskId = await addTask(manager.memberId, new Date(Date.now() + 3_600_000).toISOString());
    const [first] = await list(manager.token);
    expect(first).toMatchObject({ type: "task_due", title: '"Library books" is due', sourceId: taskId, readAt: null });

    await markRead(call(manager.token), { params: Promise.resolve({ id: first!.id }) });
    const again = await list(manager.token);
    expect(again).toHaveLength(1);
    expect(again[0]!.readAt).not.toBeNull();

    await db.update(tasks).set({ title: "Books" }).where(eq(tasks.id, taskId));
    expect((await list(manager.token))[0]!.title).toBe('"Books" is due');

    await db.update(tasks).set({ completedAt: new Date().toISOString() }).where(eq(tasks.id, taskId));
    expect(await list(manager.token)).toEqual([]);
  });

  it("stay read through the clean-up while the task is open", async () => {
    await addTask(manager.memberId, "2020-01-01T09:00:00");
    await list(manager.token);
    await db.update(notifications).set({ readAt: "2020-01-02T09:00:00.000Z", createdAt: "2020-01-02T09:00:00.000Z" });
    await runCleanupJob();
    expect((await list(manager.token))[0]!.readAt).toBe("2020-01-02T09:00:00.000Z");
  });

  it("aren't pushed out of the list by newer notifications", async () => {
    await addTask(manager.memberId, "2020-01-01T09:00:00");
    await list(manager.token);
    await db.update(notifications).set({ createdAt: "2020-01-02T09:00:00.000Z" });
    for (let i = 0; i < 50; i++) await emitNotification({ memberId: manager.memberId, type: "chore_completed", title: `Chore ${i}` });
    const items = await list(manager.token);
    expect(items).toHaveLength(50);
    expect(items.at(-1)!.type).toBe("task_due");
  });

  it("go by the household's clock", async () => {
    await addTask(manager.memberId, "2026-07-16T12:30:00", "Within a day");
    await addTask(manager.memberId, "2026-07-16T14:00:00", "Later");
    await addTask(admin.memberId, "2026-07-15T14:00:00", "Someone else's");
    await updateCurrentNotifications(manager.memberId, NOW);
    expect((await stored(manager.memberId)).map((n) => n.title)).toEqual(['"Within a day" is due']);
  });
});

describe("tonight's dinner", () => {
  it("is told from noon to those who asked for it, and follows the meal plan", async () => {
    const planId = await createPlan(currentWeekStart(NOW, "America/New_York"));
    const entryId = await addEntry(planId, await createRecipe({ name: "Tacos" }), 2);
    await addEntry(planId, await createRecipe({ name: "Tomorrow's soup" }), 3);
    const titles = async (now: Date) => {
      await updateCurrentNotifications(manager.memberId, now);
      return (await stored(manager.memberId)).map((n) => n.title);
    };
    expect(await titles(NOW)).toEqual([]);
    await putChoice(call(manager.token, { type: "dinner_tonight", enabled: true }));
    expect(await titles(new Date("2026-07-15T15:59:00Z"))).toEqual([]);
    expect(await titles(NOW)).toEqual(["Tonight: Tacos"]);
    await db.update(mealPlanEntries).set({ entryKind: "leftovers", recipeId: null }).where(eq(mealPlanEntries.id, entryId));
    expect(await titles(NOW)).toEqual(["Tonight: Leftovers"]);
    expect(await titles(new Date("2026-07-16T17:00:00Z"))).toEqual(["Tonight: Tomorrow's soup"]);
  });
});

describe("choices", () => {
  it("list what the role can get", async () => {
    const types = async (token: string) => (await choices(token)).map((c) => c.type);
    expect(await types(admin.token)).toContain("backup_failed");
    expect(await types(manager.token)).toEqual(["chore_completed", "reward_redeemed", "task_due", "dinner_tonight"]);
    expect(await types((await login("household_member")).token)).not.toContain("chore_completed");
  });

  it("stop a kind for that person only", async () => {
    const res = await putChoice(call(manager.token, { type: "chore_completed", enabled: false }));
    expect((await res.json()).data).toContainEqual(expect.objectContaining({ type: "chore_completed", enabled: false }));
    const content = { type: "chore_completed", title: "Done" } as const;
    expect(await emitNotification({ ...content, memberId: manager.memberId })).toBe(false);
    expect(await emitNotification({ ...content, memberId: admin.memberId })).toBe(true);

    await addTask(manager.memberId, "2020-01-01T09:00:00");
    expect(await list(manager.token)).toHaveLength(1);
    await putChoice(call(manager.token, { type: "task_due", enabled: false }));
    expect(await list(manager.token)).toEqual([]);
  });

  it("refuse an unknown kind and one that isn't theirs", async () => {
    expect((await putChoice(call(manager.token, { type: "nonsense", enabled: true }))).status).toBe(400);
    expect((await putChoice(call(manager.token, { type: "backup_failed", enabled: true }))).status).toBe(403);
  });
});

describe("the list", () => {
  it("leaves out what the person's role no longer covers", async () => {
    await emitNotification({ memberId: manager.memberId, type: "backup_failed", title: "Backup failed" });
    expect(await list(manager.token)).toEqual([]);
  });

  it("is newest first and gives every time as ISO", async () => {
    await db.insert(notifications).values([
      { id: "a", memberId: admin.memberId, type: "app_update", title: "Older", createdAt: "2026-07-15T08:00:00.000Z" },
      { id: "b", memberId: admin.memberId, type: "app_update", title: "Newer", createdAt: "2026-07-15 09:00:00" },
    ]);
    expect((await list(admin.token)).map((n) => [n.title, n.createdAt])).toEqual([
      ["Newer", "2026-07-15T09:00:00Z"],
      ["Older", "2026-07-15T08:00:00.000Z"],
    ]);
  });
});

describe("what jobs tell admins", () => {
  it("is a sync problem once a day, taken back when it works again", async () => {
    await notifySyncFailed();
    await notifySyncFailed();
    expect(await stored(admin.memberId)).toHaveLength(1);
    expect(await stored(manager.memberId)).toEqual([]);
    await clearSyncFailed();
    expect(await stored(admin.memberId)).toEqual([]);
  });

  it("is each new version once, then that it was installed", async () => {
    await setSettingRaw(SETTING_KEYS.LAST_RUN_VERSION, "1.0.0");
    await notifyUpdateAvailable("1.1.0");
    await notifyUpdateAvailable("1.1.0");
    expect((await stored(admin.memberId)).map((n) => n.title)).toEqual(["Home CMS 1.1.0 is available"]);
    await db.delete(notifications); // by the clean-up, later
    await notifyUpdateAvailable("1.1.0");
    expect(await stored(admin.memberId)).toEqual([]);
    await notifyVersionChange("1.1.0");
    await notifyVersionChange("1.1.0");
    expect((await stored(admin.memberId)).map((n) => n.title)).toEqual(["Home CMS now runs version 1.1.0"]);
  });

  it("is the first update from a version that didn't keep track, but not a new home", async () => {
    await db.delete(settings).where(eq(settings.key, SETTING_KEYS.LAST_RUN_VERSION));
    await setSettingRaw(SETTING_KEYS.SETUP_COMPLETE, "0");
    await notifyVersionChange("1.0.0");
    expect(await stored(admin.memberId)).toEqual([]);
    await db.delete(settings).where(eq(settings.key, SETTING_KEYS.LAST_RUN_VERSION));
    await setSettingRaw(SETTING_KEYS.SETUP_COMPLETE, "1");
    await notifyVersionChange("1.0.0");
    expect(await stored(admin.memberId)).toHaveLength(1);
  });
});

