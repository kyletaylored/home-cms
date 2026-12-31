"use client";

import { useCallback, useRef, useState } from "react";
import { Pipette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { TokenInspector } from "./token-inspector";

/** Wraps the specimen area; the `dark` class flips every theme variable below it. */
export function PreviewShell({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<"light" | "dark">("light");
  const [inspecting, setInspecting] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    setInspecting(false);
    toggle.current?.focus();
  }, []);
  return (
    <div className={cn(mode === "dark" && "dark")}>
      <div ref={area} data-inspect className="relative rounded-lg bg-background p-3 text-foreground md:p-5">
        <div data-inspect-skip className="relative z-20 mb-6 flex flex-wrap items-center gap-3">
          <Tabs value={mode} onValueChange={(v) => setMode(v === "dark" ? "dark" : "light")}>
            <TabsList aria-label="Preview theme">
              <TabsTrigger value="light">Light</TabsTrigger>
              <TabsTrigger value="dark">Dark</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button ref={toggle} variant="outline" aria-pressed={inspecting} onClick={() => setInspecting(!inspecting)}>
            <Pipette aria-hidden />
            Inspect tokens
          </Button>
          <span className="text-sm text-muted-foreground">Specimens below follow the preview theme.</span>
        </div>
        {children}
        {inspecting && <TokenInspector area={area} mode={mode} onClose={close} />}
      </div>
    </div>
  );
}
