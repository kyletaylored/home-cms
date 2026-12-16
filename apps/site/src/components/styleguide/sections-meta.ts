// Section ids are stable slugs with no numbers, so inserting a section never breaks a #anchor. The
// number shown next to a title is display only: its position in this list.
export const STYLEGUIDE_GROUPS = [
  {
    label: "Foundations",
    items: [
      { id: "colour", title: "Colour" },
      { id: "member-colours", title: "Member colours" },
      { id: "typography", title: "Typography" },
      { id: "spacing", title: "Spacing" },
      { id: "radius", title: "Radius" },
      { id: "motion", title: "Motion" },
      { id: "icons", title: "Icons" },
      { id: "system-tokens", title: "Status, layers and focus" },
    ],
  },
  {
    label: "Components",
    items: [
      { id: "buttons", title: "Buttons" },
      { id: "badges-and-tags", title: "Badges and tags" },
      { id: "form-controls", title: "Form controls" },
      { id: "cards", title: "Cards" },
      { id: "states", title: "States" },
    ],
  },
  {
    label: "Patterns",
    items: [
      { id: "forms", title: "Forms" },
      { id: "patterns", title: "Patterns" },
      { id: "do-and-dont", title: "Do and don't" },
    ],
  },
  {
    label: "Guidelines",
    items: [
      { id: "accessibility", title: "Accessibility" },
      { id: "responsive", title: "Responsive" },
    ],
  },
  { label: "Reference", items: [{ id: "component-index", title: "Component index" }] },
] as const;

const ORDER: string[] = STYLEGUIDE_GROUPS.flatMap((g) => g.items.map((i) => i.id));

/** Display number for a section id: its position in the list, "01", "02", ... */
export function sectionNumber(id: string): string {
  return String(ORDER.indexOf(id) + 1).padStart(2, "0");
}

/** { id: "colour", title: "Colour" } -> "01 Colour" */
export function indexLabel(item: { id: string; title: string }): string {
  return `${sectionNumber(item.id)} ${item.title}`;
}
