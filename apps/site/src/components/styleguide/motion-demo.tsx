"use client";

import { useState } from "react";
import { Check, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MemberDot } from "@/components/member-dot";
import { MEMBER_COLORS } from "@home-cms/shared";

export function ReplayChore() {
  const [run, setRun] = useState(0);
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div
        key={run}
        className="flex min-h-14 min-w-0 flex-1 animate-chore-pop items-center gap-3 rounded-lg border bg-card px-3"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Check className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        </span>
        <span className="truncate text-sm font-medium">Set the table</span>
        <MemberDot color={MEMBER_COLORS[1]} className="ml-auto" />
      </div>
      <Button variant="outline" onClick={() => setRun((n) => n + 1)}>
        <RotateCcw className="mr-2 h-4 w-4" strokeWidth={1.75} aria-hidden />
        Replay
      </Button>
    </div>
  );
}
