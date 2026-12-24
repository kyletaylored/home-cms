import { db } from "@/lib/db/client";
import { choreAssignments, familyMembers, mealPlanEntries, memberAvoidances, SETTING_KEYS } from "@/lib/db/schema";
import { getSetting, setSetting } from "@/lib/db/settings";

export interface OnboardingStep {
  id: "family" | "avoidances" | "chores" | "meals";
  label: string;
  description: string;
  href: string;
  done: boolean;
}

/**
 * What a new household still has to do, read from its real data so a step ticks itself off however it was done.
 * Null when there is nothing to show: every step is done, or an admin hid the list.
 */
export async function getOnboardingSteps(): Promise<OnboardingStep[] | null> {
  if ((await getSetting(SETTING_KEYS.ONBOARDING_HIDDEN)) === "1") return null;

  const [members, avoidances, assignments, meals] = await Promise.all([
    db.select({ id: familyMembers.id }).from(familyMembers).limit(2),
    db.select({ id: memberAvoidances.id }).from(memberAvoidances).limit(1),
    db.select({ id: choreAssignments.id }).from(choreAssignments).limit(1),
    db.select({ id: mealPlanEntries.id }).from(mealPlanEntries).limit(1),
  ]);

  const steps: OnboardingStep[] = [
    {
      id: "family",
      label: "Add your family",
      description: "Everyone who lives here, with or without a login",
      href: "/family",
      done: members.length > 1,
    },
    {
      id: "avoidances",
      label: "Note foods people avoid",
      description: "Recipes then warn you about them",
      href: "/family",
      done: avoidances.length > 0,
    },
    {
      id: "chores",
      label: "Give chores to people",
      description: "Choose who does what, and how often",
      href: "/chores/manage",
      done: assignments.length > 0,
    },
    {
      id: "meals",
      label: "Plan your first meals",
      description: "Fill the week, then shop from the list",
      href: "/planner",
      done: meals.length > 0,
    },
  ];
  if (steps.some((step) => !step.done)) return steps;
  // Finished for good: deleting the only chore later must not bring the list back.
  await setSetting(SETTING_KEYS.ONBOARDING_HIDDEN, "1");
  return null;
}
