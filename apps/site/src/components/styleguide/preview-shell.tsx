"use client";

import { useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

/** Wraps the specimen area; the `dark` class flips every theme variable below it. */
export function PreviewShell({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<"light" | "dark">("light");
  return (
    <div className={cn(mode === "dark" && "dark")}>
      <div className="rounded-lg bg-background p-3 text-foreground md:p-5">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <Tabs value={mode} onValueChange={(v) => setMode(v === "dark" ? "dark" : "light")}>
            <TabsList aria-label="Preview theme">
              <TabsTrigger value="light">Light</TabsTrigger>
              <TabsTrigger value="dark">Dark</TabsTrigger>
            </TabsList>
          </Tabs>
          <span className="text-sm text-muted-foreground">Specimens below follow the preview theme.</span>
        </div>
        {children}
      </div>
    </div>
  );
}
