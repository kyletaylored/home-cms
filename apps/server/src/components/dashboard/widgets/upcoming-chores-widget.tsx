"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ChoreBoardItem } from "@/lib/chores/getChoreBoard";

export function UpcomingChoresWidget({ board }: { board: ChoreBoardItem[] }) {
  const due = board.filter((item) => item.due && !item.done);

  return (
    <Card className="h-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm text-muted-foreground">Chores due today</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {due.length === 0 ? (
          <p className="text-sm text-muted-foreground">All caught up</p>
        ) : (
          <ul className="space-y-1">
            {due.slice(0, 5).map((item) => (
              <li key={`${item.chore.id}-${item.memberId ?? "anyone"}`} className="truncate text-sm">
                {item.chore.name}
              </li>
            ))}
          </ul>
        )}
        {due.length > 5 && <p className="text-xs text-muted-foreground">+{due.length - 5} more</p>}
        <Link href="/chores" className="inline-block text-xs font-medium text-primary underline">
          Open chores
        </Link>
      </CardContent>
    </Card>
  );
}
