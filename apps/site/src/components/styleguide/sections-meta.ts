export const STYLEGUIDE_GROUPS = [
  {
    label: "Foundations",
    items: [
      { id: "01-colour", title: "Colour" },
      { id: "02-member-colours", title: "Member colours" },
      { id: "03-typography", title: "Typography" },
      { id: "04-spacing", title: "Spacing" },
      { id: "05-radius", title: "Radius" },
      { id: "06-motion", title: "Motion" },
      { id: "07-icons", title: "Icons" },
    ],
  },
  {
    label: "Components",
    items: [
      { id: "08-buttons", title: "Buttons" },
      { id: "09-badges-and-tags", title: "Badges and tags" },
      { id: "10-form-controls", title: "Form controls" },
      { id: "11-cards", title: "Cards" },
    ],
  },
  {
    label: "Patterns",
    items: [
      { id: "12-patterns", title: "Patterns" },
      { id: "13-do-and-dont", title: "Do and don't" },
    ],
  },
  { label: "Reference", items: [{ id: "14-component-index", title: "Component index" }] },
] as const;

/** "01-colour" -> "01 Colour" */
export function indexLabel(item: { id: string; title: string }): string {
  return `${item.id.slice(0, 2)} ${item.title}`;
}
