import { moveElement, verticalCompactor, type Layout } from "react-grid-layout/core";
import { DASHBOARD_COLUMNS as COLS, DASHBOARD_MAX_HEIGHT } from "@home-cms/shared";

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** A widget in the editor. Each type is on a dashboard at most once, so the type is its id. */
export interface PlacedWidget {
  widgetDefinitionId: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * What the editor changes: every widget with its place on the grid, in the order a phone stacks them. The order follows
 * the grid (left to right, top to bottom) until someone changes it on a phone.
 */
export type Arrangement = PlacedWidget[];

export const WIDGET_SIZES = [
  { w: 1, h: 1 },
  { w: 2, h: 1 },
  { w: 1, h: 2 },
  { w: 2, h: 2 },
  { w: 4, h: 2 },
] as const;

export const sizeLabel = ({ w, h }: { w: number; h: number }) => `${w} × ${h}`;

const toLayout = (widgets: Arrangement): Layout =>
  widgets.map(({ widgetDefinitionId, x, y, w, h }) => ({ i: widgetDefinitionId, x, y, w, h }));

const readingOrder = (widgets: Arrangement) => [...widgets].sort((a, b) => a.y - b.y || a.x - b.x);
const ids = (widgets: Arrangement) => widgets.map((widget) => widget.widgetDefinitionId).join();

export const sameArrangement = (a: Arrangement, b: Arrangement) =>
  a.length === b.length &&
  a.every((one, i) => {
    const other = b[i]!;
    return one.widgetDefinitionId === other.widgetDefinitionId && one.x === other.x && one.y === other.y && one.w === other.w && one.h === other.h;
  });

/** Takes over places from the grid. The phone order moves along unless someone has set it by hand. */
export function withLayout(widgets: Arrangement, layout: Layout): Arrangement {
  const next = widgets.map((widget) => {
    const item = layout.find((entry) => entry.i === widget.widgetDefinitionId);
    return item ? { ...widget, x: item.x, y: item.y, w: item.w, h: item.h } : widget;
  });
  return ids(widgets) === ids(readingOrder(widgets)) ? readingOrder(next) : next;
}

/** Closes gaps upwards and pushes overlapping widgets down, as the grid itself does. */
export const settle = (widgets: Arrangement): Arrangement =>
  withLayout(widgets, verticalCompactor.compact(toLayout(widgets), COLS));

function firstFreeSpot(placed: Arrangement, { w, h }: { w: number; h: number }): { x: number; y: number } {
  for (let y = 0; ; y++) {
    for (let x = 0; x + w <= COLS; x++) {
      if (!placed.some((o) => x < o.x + o.w && o.x < x + w && y < o.y + o.h && o.y < y + h)) return { x, y };
    }
  }
}

/** Puts each widget in turn in the first spot where it fits. */
export function pack(widgets: Array<Omit<PlacedWidget, "x" | "y">>): Arrangement {
  const placed: Arrangement = [];
  for (const { widgetDefinitionId, w, h } of widgets) {
    const width = Math.min(w, COLS);
    placed.push({ widgetDefinitionId, w: width, h, ...firstFreeSpot(placed, { w: width, h }) });
  }
  return readingOrder(placed);
}

/** Closes the gaps, also sideways, keeping the widgets in roughly the same order. */
export function tidy(widgets: Arrangement): Arrangement {
  return withLayout(widgets, toLayout(pack(readingOrder(widgets))));
}

export function addWidget(widgets: Arrangement, widget: Omit<PlacedWidget, "x" | "y">): Arrangement {
  const added = { ...widget, ...firstFreeSpot(widgets, widget) };
  return ids(widgets) === ids(readingOrder(widgets)) ? readingOrder([...widgets, added]) : [...widgets, added];
}

export const removeWidget = (widgets: Arrangement, id: string): Arrangement =>
  settle(widgets.filter((widget) => widget.widgetDefinitionId !== id));

export function resizeWidget(widgets: Arrangement, id: string, size: { w: number; h: number }): Arrangement {
  const w = clamp(size.w, 1, COLS);
  const h = clamp(size.h, 1, DASHBOARD_MAX_HEIGHT);
  const next = widgets.map((widget) =>
    widget.widgetDefinitionId === id ? { ...widget, w, h, x: Math.min(widget.x, COLS - w) } : widget,
  );
  return ids(widgets) === ids(readingOrder(widgets)) ? readingOrder(settle(next)) : settle(next);
}

export type Direction = "left" | "right" | "up" | "down";

/** Moves a widget one place on the grid: past its neighbour where one step alone would fall back. */
export function moveWidget(widgets: Arrangement, id: string, direction: Direction): Arrangement {
  const widget = widgets.find((entry) => entry.widgetDefinitionId === id);
  if (!widget) return widgets;
  const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[direction] as [number, number];
  const bottom = Math.max(...widgets.map((entry) => entry.y + entry.h));
  for (let step = 1; ; step++) {
    const x = widget.x + dx * step;
    const y = widget.y + dy * step;
    if (x < 0 || x + widget.w > COLS || y < 0 || y > bottom) return widgets;
    const layout = toLayout(widgets).map((item) => ({ ...item }));
    const moved = moveElement(layout, layout.find((item) => item.i === id)!, x, y, true, false, "vertical", COLS);
    const next = withLayout(widgets, verticalCompactor.compact(moved, COLS));
    const now = next.find((entry) => entry.widgetDefinitionId === id)!;
    // Only a step the right way counts: closing a gap can also pull the widget somewhere else.
    if ((now.x - widget.x) * dx + (now.y - widget.y) * dy > 0) return next;
  }
}

/** Moves a widget one place up or down in the phone order. The grid stays as it is. */
export function moveInOrder(widgets: Arrangement, id: string, by: -1 | 1): Arrangement {
  const from = widgets.findIndex((widget) => widget.widgetDefinitionId === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= widgets.length) return widgets;
  const next = [...widgets];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

/**
 * Rows saved before the grid existed have no place yet; they are packed in order. PUT /api/dashboard/layout/reorder
 * accepts any size and place, so those are brought back onto the grid.
 */
export function toArrangement(
  rows: Array<{
    widgetDefinitionId: string;
    gridX: number | null;
    gridY: number | null;
    widthCols: number | null;
    heightRows: number | null;
  }>,
  sizeOf: (widgetDefinitionId: string) => { w: number; h: number },
): Arrangement {
  const unique = rows.filter((row, i) => rows.findIndex((other) => other.widgetDefinitionId === row.widgetDefinitionId) === i);
  const sized = unique.map((row) => {
    const size = sizeOf(row.widgetDefinitionId);
    return { row, widgetDefinitionId: row.widgetDefinitionId, w: clamp(row.widthCols ?? size.w, 1, COLS), h: clamp(row.heightRows ?? size.h, 1, DASHBOARD_MAX_HEIGHT) };
  });
  if (unique.some((row) => row.gridX === null || row.gridY === null)) return pack(sized);
  return settle(sized.map(({ row, ...widget }) => ({ ...widget, x: clamp(row.gridX!, 0, COLS - widget.w), y: row.gridY! })));
}

export interface StartingLayout {
  id: string;
  name: string;
  widgets: ReadonlyArray<{ id: string; w: number; h: number }>;
}

/** Our own arrangements. Each is packed in order, so the sizes add up to full rows. */
export const STARTING_LAYOUTS: readonly StartingLayout[] = [
  {
    id: "standard",
    name: "Standard",
    widgets: [
      { id: "calendar_summary", w: 2, h: 2 },
      { id: "upcoming_chores", w: 1, h: 1 },
      { id: "clock", w: 1, h: 1 },
      { id: "weather", w: 1, h: 1 },
    ],
  },
  {
    id: "family-board",
    name: "Family board",
    widgets: [
      { id: "clock", w: 1, h: 1 },
      { id: "upcoming_chores", w: 1, h: 2 },
      { id: "meal_preview", w: 1, h: 2 },
      { id: "list_preview", w: 1, h: 2 },
      { id: "weather", w: 1, h: 1 },
      { id: "member_schedule", w: 4, h: 2 },
    ],
  },
  {
    id: "planning",
    name: "Planning",
    widgets: [
      { id: "calendar_month", w: 2, h: 3 },
      { id: "calendar_summary", w: 2, h: 2 },
      { id: "clock", w: 1, h: 1 },
      { id: "weather", w: 1, h: 1 },
      { id: "tasks_today", w: 1, h: 2 },
      { id: "meal_preview", w: 1, h: 2 },
      { id: "birthdays", w: 2, h: 2 },
    ],
  },
  {
    id: "chores-rewards",
    name: "Chores and rewards",
    widgets: [
      { id: "upcoming_chores", w: 1, h: 2 },
      { id: "family_balances", w: 2, h: 2 },
      { id: "leaderboard", w: 1, h: 2 },
      { id: "tasks_today", w: 2, h: 2 },
      { id: "clock", w: 1, h: 1 },
      { id: "weather", w: 1, h: 1 },
    ],
  },
];

export const startingLayout = (layout: StartingLayout): Arrangement =>
  pack(layout.widgets.map(({ id, w, h }) => ({ widgetDefinitionId: id, w, h })));
