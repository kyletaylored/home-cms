"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ChoreBoardItem } from "@/lib/chores/getChoreBoard";
import { OwnedRow } from "@/components/owned-row";
import { WidgetLink } from "../widget-link";

export function UpcomingChoresWidget({
  board,
  members,
}: {
  board: ChoreBoardItem[];
  members: Array<{ id: string; name: string; avatarColor: string | null }>;
}) {
  const due = board.filter((item) => item.due && !item.done);

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader className="shrink-0 pb-2">
        <CardTitle>Chores due today</CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 space-y-2 overflow-y-auto">
        {due.length === 0 ? (
          <p className="text-sm text-muted-foreground">All caught up</p>
        ) : (
          <ul className="space-y-1.5">
            {due.slice(0, 5).map((item) => {
              const owner = members.find((member) => member.id === item.memberId);
              return (
                <li key={`${item.chore.id}-${item.memberId ?? "anyone"}`}>
                  <OwnedRow compact owner={owner} title={item.chore.name} meta={<span className="sr-only">{owner?.name ?? "Anyone"}</span>} />
                </li>
              );
            })}
          </ul>
        )}
        {due.length > 5 && <p className="text-xs text-muted-foreground">+{due.length - 5} more</p>}
        <WidgetLink href="/chores">
          Open chores
        </WidgetLink>
      </CardContent>
    </Card>
  );
}
