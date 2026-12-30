import { and, asc, eq, isNotNull, isNull, lt } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { familyMembers, dashboardLayouts, dashboardLayoutWidgets, dashboardWidgetDefinitions, tasks } from "@/lib/db/schema";
import { getUnifiedRange } from "@/lib/calendar/getUnifiedRange";
import { addDays, dateOnly, monthGridDates } from "@/lib/calendar/dateRange";
import { getChoreBoard } from "@/lib/chores/getChoreBoard";
import { getForecast } from "@/lib/weather/getForecast";
import { getBalance } from "@/lib/chores/getBalance";
import { getActiveListsWithItems } from "@/lib/lists/getListsWithItems";
import { computeUpcomingBirthdays } from "@/lib/family/getUpcomingBirthdays";
import type { MemberBalance, Poll, UnifiedCalendarItem } from "@home-cms/shared";
import type { DashboardWidgetRow, DashboardCatalogEntry } from "@/components/dashboard/dashboard-grid";
import { getPolls } from "@/lib/polls/service";
import { getWeekNutrition, type FoodGroupProgress } from "@/lib/planner/nutrition";
import { householdTimeZone, householdToday } from "@/lib/date-household";

export interface DashboardData {
  widgets: DashboardWidgetRow[];
  catalog: DashboardCatalogEntry[];
  calendarItems: Awaited<ReturnType<typeof getUnifiedRange>>;
  overdueTasks: Array<Extract<UnifiedCalendarItem, { kind: "task" }>>;
  monthItems: Awaited<ReturnType<typeof getUnifiedRange>> | null;
  today: string;
  choreBoard: Awaited<ReturnType<typeof getChoreBoard>>;
  forecast: Awaited<ReturnType<typeof getForecast>>;
  members: Array<{ id: string; name: string; avatarColor: string | null }>;
  balances: MemberBalance[];
  lists: Awaited<ReturnType<typeof getActiveListsWithItems>>;
  birthdays: ReturnType<typeof computeUpcomingBirthdays>;
  /** The newest open poll, or else the latest result. Null if this viewer's Home can't show it. */
  poll: Poll | null;
  /** Empty if this viewer's Home can't show it. */
  nutrition: FoodGroupProgress[];
  viewer: { memberId: string | null; onlySelf: boolean };
  timeZone: string;
}

async function screenLayoutMember(memberId: string | null): Promise<{ id: string } | undefined> {
  const layouts = await db
    .select({ id: dashboardLayouts.memberId })
    .from(dashboardLayouts)
    .orderBy(asc(dashboardLayouts.createdAt), asc(dashboardLayouts.id));
  return layouts.find((layout) => layout.id === memberId) ?? layouts[0];
}

// Shared by /dashboard and any page rendered for a signed-in member with
// kiosk mode on (kiosk mode reuses the same route, just with a trimmed nav
// — see app/(app)/layout.tsx — rather than a separate dashboard-only page).
// A paired kitchen screen shows the widgets of the member who added it. If that member is gone, it shows the
// household's oldest layout.
export async function getDashboardData(
  viewer: { userId: string; isChild?: boolean; /** Kiosk mode with a login. */ sharedScreen?: boolean } | { screenOfMemberId: string | null },
): Promise<DashboardData> {
  // Everything here reaches the browser, so a child only gets their own balance.
  const ownBalanceOnly = "userId" in viewer && viewer.isChild;
  const member =
    "userId" in viewer
      ? await db.query.familyMembers.findFirst({ where: eq(familyMembers.userId, viewer.userId) })
      : await screenLayoutMember(viewer.screenOfMemberId);

  const widgets = member
    ? await (async () => {
        const layout = await db.query.dashboardLayouts.findFirst({
          where: eq(dashboardLayouts.memberId, member.id),
        });
        if (!layout) return [];
        return db.query.dashboardLayoutWidgets.findMany({
          where: eq(dashboardLayoutWidgets.layoutId, layout.id),
          orderBy: (w, { asc }) => asc(w.sortOrder),
        });
      })()
    : [];

  const definitions = await db.select().from(dashboardWidgetDefinitions);
  const catalog = definitions.map((d) => ({
    id: d.id,
    label: d.label,
    defaultWidthCols: d.defaultWidthCols,
    defaultHeightRows: d.defaultHeightRows,
  }));

  const allMembers = await db.select().from(familyMembers);

  const today = await householdToday();
  // The month-calendar widget needs a full 6-week grid's worth of items —
  // only fetch that wider range for someone who has the widget, or who can
  // add it and sees it with their own events in the editor.
  const canArrange = "userId" in viewer && !viewer.isChild;
  const needsMonth = canArrange || widgets.some((w) => w.widgetDefinitionId === "calendar_month");
  const monthDates = needsMonth ? monthGridDates(today) : null;

  const [rangeItems, overdueTaskRows, monthRangeItems, choreBoard, forecast, balances, lists] = await Promise.all([
    getUnifiedRange(today, addDays(today, 3)),
    db
      .select()
      .from(tasks)
      .where(and(isNotNull(tasks.dueAt), isNull(tasks.completedAt), lt(tasks.dueAt, today))),
    monthDates ? getUnifiedRange(monthDates[0], monthDates[monthDates.length - 1]) : Promise.resolve(null),
    getChoreBoard(),
    getForecast(),
    Promise.all(allMembers.filter((m) => !ownBalanceOnly || m.id === member?.id).map((m) => getBalance(m.id))),
    getActiveListsWithItems(),
  ]);
  // The calendar-summary widget is a quick glance at events/meals/tasks —
  // chores get their own dedicated widget (and page), so they're excluded
  // here the same way the main calendar's chore filter defaults to off.
  const calendarItems = rangeItems.filter((item) => item.kind !== "chore");
  const overdueTasks: Array<Extract<UnifiedCalendarItem, { kind: "task" }>> = overdueTaskRows.map((task) => ({
    kind: "task",
    id: task.id,
    title: task.title,
    date: dateOnly(task.dueAt!),
    completed: false,
    memberId: task.assignedMemberId,
  }));
  const monthItems = monthRangeItems ? monthRangeItems.filter((item) => item.kind !== "chore") : null;

  // Everything here reaches the browser, so a kitchen screen only gets birthdays if its Home shows them.
  const showsBirthdays = "userId" in viewer || widgets.some((w) => w.widgetDefinitionId === "birthdays");
  const birthdays = showsBirthdays ? computeUpcomingBirthdays(allMembers, today) : [];

  const viewerOfPolls = {
    // Nobody is signed in on a kitchen screen, although it shows the layout of whoever added it.
    memberId: "userId" in viewer && !viewer.sharedScreen ? (member?.id ?? null) : null,
    onlySelf: Boolean(ownBalanceOnly),
  };
  const showsPoll = canArrange || widgets.some((w) => w.widgetDefinitionId === "poll");
  const [poll = null] = showsPoll ? await getPolls(viewerOfPolls.memberId, { limit: 1 }) : [];

  return {
    widgets,
    catalog,
    calendarItems,
    overdueTasks,
    monthItems,
    today,
    choreBoard,
    forecast,
    members: allMembers.map((m) => ({ id: m.id, name: m.name, avatarColor: m.avatarColor })),
    balances,
    lists,
    birthdays,
    poll,
    nutrition: canArrange || widgets.some((w) => w.widgetDefinitionId === "nutrition") ? await getWeekNutrition() : [],
    viewer: viewerOfPolls,
    timeZone: await householdTimeZone(),
  };
}
