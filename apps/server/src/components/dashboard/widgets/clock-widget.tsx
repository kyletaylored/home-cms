"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useUnits } from "@/lib/units/units-context";

// Lazy-initialized so the very first client render already has a real
// Date (server and client will legitimately differ by render time —
// suppressHydrationWarning below is exactly what that prop exists for).
// The interval only ever calls setState from its own callback, not
// synchronously in the effect body, which is what the tick actually needs
// (subscribing to an external clock), not a same-render derived value.
export function ClockWidget() {
  const { timeFormat } = useUnits();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader className="shrink-0 pb-2">
        <CardTitle className="text-sm text-muted-foreground">Clock</CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 overflow-y-auto">
        <p className="text-xl font-medium tabular-nums" suppressHydrationWarning>
          {now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: timeFormat === "12h" })}
        </p>
        <p className="text-sm text-muted-foreground" suppressHydrationWarning>
          {now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}
        </p>
      </CardContent>
    </Card>
  );
}
