import type { UnifiedCalendarItem } from "@home-cms/shared";
import type { CalendarMember } from "./types";

const KIND_LABEL: Record<UnifiedCalendarItem["kind"], string> = {
  event: "Event",
  meal: "Meal",
  task: "Task",
  chore: "Chore",
};

/** Member color for the dot, or null when the item has no owner (meals, unassigned) so the caller uses a neutral dot. */
export function itemDotColor(
  item: UnifiedCalendarItem,
  membersById: Record<string, CalendarMember | undefined>,
): string | null {
  if (item.kind === "meal") return null;
  const member = item.memberId ? membersById[item.memberId] : undefined;
  return member?.avatarColor ?? null;
}

/** Muted sentence-case meta line, e.g. "Meal · dinner" or "Event · Kid 1". */
export function itemMeta(
  item: UnifiedCalendarItem,
  membersById: Record<string, CalendarMember | undefined>,
): string {
  const parts: string[] = [KIND_LABEL[item.kind]];
  if (item.kind === "meal") {
    parts.push(String(item.mealSlot).toLowerCase());
  } else {
    const member = item.memberId ? membersById[item.memberId] : undefined;
    if (member) parts.push(member.name);
  }
  if ((item.kind === "task" && item.completed) || (item.kind === "chore" && item.done)) parts.push("done");
  return parts.join(" · ");
}

export function isItemDone(item: UnifiedCalendarItem): boolean {
  return (item.kind === "task" && item.completed) || (item.kind === "chore" && item.done);
}
