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
    label: "Inputs",
    items: [
      { id: "search-and-combobox", title: "Search and combobox" },
      { id: "date-and-time", title: "Date and time" },
      { id: "image-upload", title: "Image upload" },
      { id: "filter-chips", title: "Filter chips" },
    ],
  },
  {
    label: "Data display",
    items: [
      { id: "avatars", title: "Avatars" },
      { id: "lists-and-tables", title: "Lists and tables" },
      { id: "pagination", title: "Pagination" },
      { id: "loading-and-progress", title: "Loading and progress" },
    ],
  },
  {
    label: "Feedback",
    items: [
      { id: "alerts", title: "Alerts and inline messages" },
      { id: "toasts", title: "Toasts" },
      { id: "empty-states", title: "Empty states" },
    ],
  },
  {
    label: "Overlays",
    items: [
      { id: "dialogs", title: "Dialogs and confirmation" },
      { id: "menus", title: "Dropdown and context menus" },
      { id: "tooltips-and-popovers", title: "Tooltips and popovers" },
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
    label: "Product patterns",
    items: [
      { id: "app-shell", title: "App shell and navigation" },
      { id: "recipe-card", title: "Recipe card" },
      { id: "recipe-detail", title: "Recipe detail" },
      { id: "recipe-form", title: "Recipe form" },
      { id: "shopping-list", title: "Shopping list" },
      { id: "calendar-and-planner", title: "Calendar and planner" },
      { id: "chores", title: "Chores" },
      { id: "polls", title: "Polls" },
      { id: "photos", title: "Photos and idle screen" },
      { id: "rewards", title: "Rewards" },
      { id: "family-management", title: "Family management" },
      { id: "settings", title: "Settings" },
      { id: "search-results", title: "Search results" },
      { id: "notifications", title: "Notifications" },
      { id: "confirmation-flows", title: "Confirmation flows" },
      { id: "onboarding", title: "Onboarding and sign-in" },
      { id: "offline-and-errors", title: "Offline and errors" },
    ],
  },
  {
    label: "Guidelines",
    items: [
      { id: "accessibility", title: "Accessibility" },
      { id: "responsive", title: "Responsive" },
    ],
  },
  {
    label: "Reference",
    items: [
      { id: "component-index", title: "Component index" },
      { id: "changelog", title: "Changelog" },
    ],
  },
] as const;

export type SectionId = (typeof STYLEGUIDE_GROUPS)[number]["items"][number]["id"];

const ORDER: string[] = STYLEGUIDE_GROUPS.flatMap((g) => g.items.map((i) => i.id));

/** Display number for a section id: its position in the list, "01", "02", ... */
export function sectionNumber(id: string): string {
  return String(ORDER.indexOf(id) + 1).padStart(2, "0");
}

/** { id: "colour", title: "Colour" } -> "01 Colour" */
export function indexLabel(item: { id: string; title: string }): string {
  return `${sectionNumber(item.id)} ${item.title}`;
}

export function sectionTitle(id: string): string {
  return STYLEGUIDE_GROUPS.flatMap((g) => [...g.items]).find((i) => i.id === id)?.title ?? id;
}
