"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Poll } from "@home-cms/shared";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/empty-state";
import { PollCard, type PollMember, type PollViewer } from "@/components/poll-card";
import { WidgetLink } from "../widget-link";

/** The newest open poll, or the latest result, ready to vote in. */
export function PollWidget({
  poll: serverPoll,
  members,
  viewer,
  timeZone,
}: {
  poll: Poll | null;
  members: PollMember[];
  viewer: PollViewer;
  timeZone: string;
}) {
  const router = useRouter();
  const [poll, setPoll] = useState(serverPoll);
  const [seen, setSeen] = useState(serverPoll);
  if (serverPoll !== seen) {
    setSeen(serverPoll);
    setPoll(serverPoll);
  }
  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader className="shrink-0 pb-2">
        <CardTitle className="text-sm text-muted-foreground">Poll</CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 space-y-3 overflow-y-auto">
        {poll ? (
          <PollCard key={poll.id} poll={poll} members={members} viewer={viewer} timeZone={timeZone} onChange={setPoll} onStale={router.refresh} bare />
        ) : (
          <EmptyState title="No polls yet" className="py-6" />
        )}
        <WidgetLink href="/polls">Open polls</WidgetLink>
      </CardContent>
    </Card>
  );
}
