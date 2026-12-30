"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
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
      {/* The time needs no visible title. */}
      <CardContent className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto p-5">
        <CardTitle className="sr-only">Clock</CardTitle>
        <p className="text-4xl font-bold tabular-nums tracking-tight" suppressHydrationWarning>
          {now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: timeFormat === "12h" })}
        </p>
        <p className="mt-1 text-base font-medium" suppressHydrationWarning>
          {now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}
        </p>
      </CardContent>
    </Card>
  );
}
