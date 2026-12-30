import { DEFAULT_MEMBER_COLOR, NEUTRAL_ITEM_COLOR, type UnifiedCalendarItem } from "@home-cms/shared";

// How a calendar item is labelled and coloured, everywhere it appears (calendar views, dashboard
// widgets). Colour only ever means a person: an item's dot is its member's colour, and meals and
// unassigned items get NEUTRAL_ITEM_COLOR. See DESIGN.md.

type Member = { name?: string; avatarColor: string | null | undefined };

const KIND_LABEL: Record<UnifiedCalendarItem["kind"], string> = {
  event: "Event",
  meal: "Meal",
  task: "Task",
  chore: "Chore",
};

/** Member color for the dot, or null when the item has no owner (meals, unassigned) so the caller uses a neutral dot. */
export function itemDotColor(
  item: UnifiedCalendarItem,
  membersById: Record<string, Member | undefined>,
): string | null {
  if (item.kind === "meal") return null;
  const member = item.memberId ? membersById[item.memberId] : undefined;
  return member ? (member.avatarColor ?? DEFAULT_MEMBER_COLOR) : null;
}

/** Muted sentence-case meta line, e.g. "Meal · dinner" or "Event · Kid 1". */
export function itemMeta(
  item: UnifiedCalendarItem,
  membersById: Record<string, Member | undefined>,
): string {
  const parts: string[] = [KIND_LABEL[item.kind]];
  if (item.kind === "meal") {
    parts.push(String(item.mealSlot).toLowerCase());
  } else {
    const member = item.memberId ? membersById[item.memberId] : undefined;
    if (member?.name) parts.push(member.name);
  }
  if ((item.kind === "task" && item.completed) || (item.kind === "chore" && item.done)) parts.push("done");
  return parts.join(" · ");
}

/** The item's dot colour: its member's colour, else the neutral item colour. */
export function itemColor(item: UnifiedCalendarItem, membersById: Record<string, Member | undefined>): string {
  return itemDotColor(item, membersById) ?? NEUTRAL_ITEM_COLOR;
}

export function isItemDone(item: UnifiedCalendarItem): boolean {
  return (item.kind === "task" && item.completed) || (item.kind === "chore" && item.done);
}
