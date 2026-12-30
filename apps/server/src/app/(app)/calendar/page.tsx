import { z } from "zod";
import { requireUserOrDevice } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { householdToday } from "@/lib/date-household";
import { getUnifiedRange } from "@/lib/calendar/getUnifiedRange";
import { getSyncOwnerId } from "@/lib/calendar/syncSettings";
import { addDays } from "@/lib/calendar/dateRange";
import { db } from "@/lib/db/client";
import { familyMembers } from "@/lib/db/schema";
import type { CalendarViewKind } from "./types";
import { CalendarShell } from "./calendar-shell";
import { PageBody } from "@/components/page-body";
import { PageHeader } from "@/components/page-header";

function mondayOnOrBefore(date: string): string {
  const isoWeekday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(date, -isoWeekday);
}

function rangeForView(view: CalendarViewKind, anchorDate: string): { start: string; end: string } {
  if (view === "day") return { start: anchorDate, end: anchorDate };
  if (view === "week") {
    const weekStart = mondayOnOrBefore(anchorDate);
    return { start: weekStart, end: addDays(weekStart, 6) };
  }
  if (view === "month") {
    const anchor = new Date(`${anchorDate}T00:00:00Z`);
    const firstOfMonth = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1));
    const firstIso = firstOfMonth.toISOString().slice(0, 10);
    const firstWeekday = (firstOfMonth.getUTCDay() + 6) % 7;
    const gridStart = addDays(firstIso, -firstWeekday);
    return { start: gridStart, end: addDays(gridStart, 41) };
  }
  return { start: anchorDate, end: addDays(anchorDate, 13) }; // agenda
}

const VALID_VIEWS: CalendarViewKind[] = ["day", "week", "month", "agenda"];

export default async function CalendarPage(props: {
  searchParams: Promise<{ view?: string; date?: string }>;
}) {
  const searchParams = await props.searchParams;
  const actor = await requireUserOrDevice();
  const user = actor.kind === "user" ? actor.user : null;

  const view: CalendarViewKind = VALID_VIEWS.includes(searchParams.view as CalendarViewKind)
    ? (searchParams.view as CalendarViewKind)
    : "week";
  const today = await householdToday();
  const date = z.iso.date().catch(today).parse(searchParams.date);

  const { start, end } = rangeForView(view, date);
  const [items, members, syncOwnerId] = await Promise.all([
    getUnifiedRange(start, end),
    db.query.familyMembers.findMany({ columns: { id: true, name: true, avatarColor: true } }),
    getSyncOwnerId(),
  ]);

  return (
    <PageBody>
      <PageHeader title="Calendar" />
      <CalendarShell
        initialView={view}
        initialDate={date}
        initialItems={items}
        members={members}
        hasExplicitViewParam={searchParams.view !== undefined}
        today={today}
        canExport={user !== null && hasRole(user, "family_manager")}
        ownsCalendarSync={user !== null && (syncOwnerId === null || syncOwnerId === user.id)}
        canRetrySync={user !== null && hasRole(user, "admin")}
      />
    </PageBody>
  );
}
