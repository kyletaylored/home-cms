"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { initials } from "@/lib/avatar-shared";
import { OwnedRow } from "@/components/owned-row";
import { isItemDone } from "@/lib/calendar/item-meta";
import { DEFAULT_MEMBER_COLOR, NEUTRAL_ITEM_COLOR, type UnifiedCalendarItem } from "@home-cms/shared";
import { WidgetLink } from "../widget-link";

// The Cozyla/Skylight-style "Today's Schedule" widget: one column per
// family member, today's items as colored chips. The rows are the shared
// OwnedRow, so a person's colour fills them exactly as in the main calendar.
export function MemberScheduleWidget({
  items,
  today,
  members,
}: {
  items: UnifiedCalendarItem[];
  today: string;
  members: Array<{ id: string; name: string; avatarColor: string | null }>;
}) {
  const todayItems = items.filter((item) => item.date === today);

  function itemMemberId(item: UnifiedCalendarItem): string | null {
    return item.kind === "chore" || item.kind === "task" || item.kind === "event" ? item.memberId : null;
  }

  const byMember = members.map((member) => ({
    member,
    items: todayItems.filter((item) => itemMemberId(item) === member.id),
  }));
  const unassigned = todayItems.filter((item) => item.kind === "meal" || itemMemberId(item) === null);

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader className="shrink-0 pb-2">
        <CardTitle>Today by person</CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 overflow-y-auto">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {byMember.map(({ member, items: memberItems }) => (
            <div key={member.id} className="min-w-0">
              <div className="mb-2 flex items-center gap-2">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                  style={{ backgroundColor: member.avatarColor ?? DEFAULT_MEMBER_COLOR }}
                >
                  {initials(member.name)}
                </span>
                <span className="truncate text-[15px] font-semibold">{member.name}</span>
              </div>
              <div className="flex flex-col gap-1.5">
                {memberItems.length === 0 ? (
                  <span className="text-xs text-muted-foreground">Nothing today</span>
                ) : (
                  memberItems.map((item) => (
                    <OwnedRow key={`${item.kind}-${item.id}`} compact avatar="none" owner={member} title={item.title} done={isItemDone(item)} />
                  ))
                )}
              </div>
            </div>
          ))}
          {unassigned.length > 0 && (
            <div className="min-w-0">
              <div className="mb-2 flex items-center gap-2">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                  style={{ backgroundColor: NEUTRAL_ITEM_COLOR }}
                >
                  ?
                </span>
                <span className="truncate text-[15px] font-semibold">Everyone</span>
              </div>
              <div className="flex flex-col gap-1.5">
                {unassigned.map((item) => (
                  <OwnedRow key={`${item.kind}-${item.id}`} compact avatar="none" owner={null} title={item.title} done={isItemDone(item)} />
                ))}
              </div>
            </div>
          )}
        </div>
        <WidgetLink href="/calendar" className="mt-3">
          Open calendar
        </WidgetLink>
      </CardContent>
    </Card>
  );
}
