"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { initials } from "@/lib/avatar-shared";
import { itemColor } from "@/lib/calendar/item-meta";
import { DEFAULT_MEMBER_COLOR, NEUTRAL_ITEM_COLOR, type UnifiedCalendarItem } from "@home-cms/shared";
import { WidgetLink } from "../widget-link";

// The Cozyla/Skylight-style "Today's Schedule" widget: one column per
// family member, today's items as colored chips. Reuses itemColor
// so a member's chip color always matches their avatar swatch, exactly as
// the main calendar does — no separate color scheme for the dashboard.
export function MemberScheduleWidget({
  items,
  today,
  members,
}: {
  items: UnifiedCalendarItem[];
  today: string;
  members: Array<{ id: string; name: string; avatarColor: string | null }>;
}) {
  const membersById = Object.fromEntries(members.map((m) => [m.id, m]));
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
        <CardTitle className="text-sm text-muted-foreground">Today by person</CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 overflow-y-auto">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {byMember.map(({ member, items: memberItems }) => (
            <div key={member.id} className="min-w-0">
              <div className="mb-1.5 flex items-center gap-1.5">
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-medium text-white"
                  style={{ backgroundColor: member.avatarColor ?? DEFAULT_MEMBER_COLOR }}
                >
                  {initials(member.name)}
                </span>
                <span className="truncate text-xs font-medium">{member.name}</span>
              </div>
              <div className="flex flex-col gap-1">
                {memberItems.length === 0 ? (
                  <span className="text-xs text-muted-foreground">Nothing today</span>
                ) : (
                  memberItems.map((item) => {
                    const dotColor = itemColor(item, membersById);
                    return (
                      <span
                        key={`${item.kind}-${item.id}`}
                        className="flex items-center gap-1.5 rounded-md border border-border bg-secondary px-1.5 py-0.5 text-xs"
                      >
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: dotColor }} />
                        <span className="truncate">{item.title}</span>
                      </span>
                    );
                  })
                )}
              </div>
            </div>
          ))}
          {unassigned.length > 0 && (
            <div className="min-w-0">
              <div className="mb-1.5 flex items-center gap-1.5">
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-medium text-white"
                  style={{ backgroundColor: NEUTRAL_ITEM_COLOR }}
                >
                  ?
                </span>
                <span className="truncate text-xs font-medium">Everyone</span>
              </div>
              <div className="flex flex-col gap-1">
                {unassigned.map((item) => {
                  const dotColor = itemColor(item, membersById);
                  return (
                    <span
                      key={`${item.kind}-${item.id}`}
                      className="flex items-center gap-1.5 rounded-md border border-border bg-secondary px-1.5 py-0.5 text-xs"
                    >
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: dotColor }} />
                      <span className="truncate">{item.title}</span>
                    </span>
                  );
                })}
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
