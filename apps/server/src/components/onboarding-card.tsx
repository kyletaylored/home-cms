"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/use-toast";
import type { OnboardingStep } from "@/lib/onboarding/getOnboardingSteps";
import { cn } from "@/lib/utils";

/** The first-days checklist on Home. Steps tick themselves off; hiding it is for the whole household, for good. */
export function OnboardingCard({ steps }: { steps: OnboardingStep[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [hidden, setHidden] = useState(false);
  const [saving, setSaving] = useState(false);
  if (hidden) return null;

  async function hide() {
    setSaving(true);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ onboarding_hidden: "1" }),
    }).catch(() => null);
    setSaving(false);
    if (res?.ok) {
      setHidden(true);
      router.refresh(); // so Back doesn't show a cached Home that still has the list
    } else toast({ title: "Couldn't hide the list. Try again.", variant: "destructive" });
  }

  return (
    <Card role="region" aria-labelledby="onboarding-title" className="space-y-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="onboarding-title" className="text-base font-medium">
            Finish setting up
          </h2>
          <p className="text-sm tabular-nums text-muted-foreground">
            {steps.filter((step) => step.done).length} of {steps.length} done
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={hide} loading={saving}>
          Hide this
        </Button>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map((step) => (
          <li key={step.id}>
            <Link
              href={step.href}
              className="flex h-full min-h-(--touch-target) items-center gap-3 rounded-md border p-3 transition-colors hover:bg-secondary"
            >
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border",
                  step.done && "border-primary bg-primary text-primary-foreground",
                )}
                aria-hidden
              >
                {step.done && <Check className="h-4 w-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-sm font-medium", step.done && "text-muted-foreground")}>
                  {step.label}
                  {step.done && <span className="sr-only"> (done)</span>}
                </span>
                <span className="block text-sm text-muted-foreground">{step.description}</span>
              </span>
              {!step.done && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
