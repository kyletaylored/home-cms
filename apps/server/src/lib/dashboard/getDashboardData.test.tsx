import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { inArray } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { db } from "@/lib/db/client";
import { familyMembers, tasks, users } from "@/lib/db/schema";
import { addDays } from "@/lib/calendar/dateRange";
import { householdToday } from "@/lib/date-household";
import { getDashboardData } from "./getDashboardData";
import { TasksTodayWidget } from "@/components/dashboard/widgets/tasks-today-widget";

const createdTaskIds: string[] = [];
const createdMemberIds: string[] = [];
const createdUserIds: string[] = [];

afterEach(async () => {
  if (createdTaskIds.length > 0) {
    await db.delete(tasks).where(inArray(tasks.id, createdTaskIds));
    createdTaskIds.length = 0;
  }
  if (createdMemberIds.length > 0) {
    await db.delete(familyMembers).where(inArray(familyMembers.id, createdMemberIds));
    createdMemberIds.length = 0;
  }
  if (createdUserIds.length > 0) {
    await db.delete(users).where(inArray(users.id, createdUserIds));
    createdUserIds.length = 0;
  }
});

async function createLoginLinkedMember() {
  const userId = randomUUID();
  const memberId = randomUUID();
  await db.insert(users).values({
    id: userId,
    name: "Dashboard Tester",
    username: `dashboard-tester-${randomUUID().slice(0, 8)}`,
    passwordHash: "not-a-real-hash",
  });
  await db.insert(familyMembers).values({ id: memberId, name: "Dashboard Tester", isKid: 0, userId });
  createdUserIds.push(userId);
  createdMemberIds.push(memberId);
  return { userId, memberId };
}

describe("getDashboardData overdue tasks", () => {
  it("returns incomplete overdue tasks separately from calendarItems and renders Overdue in TasksTodayWidget", async () => {
    const { userId, memberId } = await createLoginLinkedMember();
    const today = await householdToday();
    const yesterday = addDays(today, -1);

    const overdueTaskId = randomUUID();
    const completedOverdueTaskId = randomUUID();
    createdTaskIds.push(overdueTaskId, completedOverdueTaskId);

    await db.insert(tasks).values([
      {
        id: overdueTaskId,
        title: "Return library books",
        dueAt: `${yesterday}T17:00:00Z`,
        assignedMemberId: memberId,
        completedAt: null,
      },
      {
        id: completedOverdueTaskId,
        title: "Already finished yesterday",
        dueAt: `${yesterday}T12:00:00Z`,
        assignedMemberId: memberId,
        completedAt: `${yesterday}T14:00:00Z`,
      },
    ]);

    const data = await getDashboardData({ userId });

    const overdue = data.overdueTasks.find((t) => t.id === overdueTaskId);
    expect(overdue).toEqual({
      kind: "task",
      id: overdueTaskId,
      title: "Return library books",
      date: yesterday,
      completed: false,
      memberId,
    });
    expect(data.overdueTasks.find((t) => t.id === completedOverdueTaskId)).toBeUndefined();
    expect(data.calendarItems.find((i) => i.id === overdueTaskId)).toBeUndefined();

    const html = renderToStaticMarkup(
      <TasksTodayWidget
        items={[...data.overdueTasks, ...data.calendarItems]}
        today={data.today}
        members={data.members}
      />,
    );
    expect(html).toContain("Return library books");
    expect(html).toContain("Overdue");
    expect(html).not.toContain("Already finished yesterday");
  });
});
