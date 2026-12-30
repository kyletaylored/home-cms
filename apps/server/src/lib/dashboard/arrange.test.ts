import { describe, expect, it } from "vitest";
import { SaveDashboardLayoutRequestSchema } from "@home-cms/shared";
import { DASHBOARD_WIDGET_DEFINITIONS } from "@/lib/db/seed-catalog";
import {
  STARTING_LAYOUTS,
  addWidget,
  moveInOrder,
  moveWidget,
  removeWidget,
  resizeWidget,
  startingLayout,
  tidy,
  toArrangement,
  withLayout,
  type Arrangement,
} from "./arrange";

const at = (widgetDefinitionId: string, x: number, y: number, w = 1, h = 1) => ({ widgetDefinitionId, x, y, w, h });
const order = (widgets: Arrangement) => widgets.map((w) => w.widgetDefinitionId).join("");
const find = (widgets: Arrangement, id: string) => widgets.find((w) => w.widgetDefinitionId === id)!;

/** Every cell is used once and every widget is on the grid. */
function expectValid(widgets: Arrangement) {
  const cells = new Set<string>();
  for (const { x, y, w, h } of widgets) {
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x + w).toBeLessThanOrEqual(4);
    for (let dx = 0; dx < w; dx++) {
      for (let dy = 0; dy < h; dy++) {
        const cell = `${x + dx},${y + dy}`;
        expect(cells.has(cell), `two widgets at ${cell}`).toBe(false);
        cells.add(cell);
      }
    }
  }
}

const board = [at("a", 0, 0, 2, 2), at("b", 2, 0), at("c", 3, 0), at("d", 2, 1)];

describe("arranging widgets", () => {
  it("adds a widget in the first free spot where it fits", () => {
    expect(find(addWidget(board, { widgetDefinitionId: "e", w: 1, h: 1 }), "e")).toMatchObject({ x: 3, y: 1 });
    expect(find(addWidget(board, { widgetDefinitionId: "e", w: 2, h: 1 }), "e")).toMatchObject({ x: 0, y: 2 });
  });

  it("moves a widget past its neighbour in each direction", () => {
    expect(find(moveWidget(board, "b", "right"), "b").x).toBe(3);
    expect(find(moveWidget(board, "c", "left"), "c").x).toBe(2);
    const down = moveWidget(board, "b", "down");
    expect(find(down, "b").y).toBeGreaterThan(find(down, "d").y);
    const up = moveWidget(board, "d", "up");
    expect(find(up, "d").y).toBeLessThan(find(up, "b").y);
    for (const next of [down, up, moveWidget(board, "a", "right")]) expectValid(next);
  });

  it("leaves a widget at the edge where it is", () => {
    expect(moveWidget(board, "a", "left")).toBe(board);
    expect(moveWidget(board, "a", "up")).toBe(board);
    expect(moveWidget(board, "c", "right")).toBe(board);
  });

  it("keeps a widget on the grid when it grows, and pushes others away", () => {
    const next = resizeWidget(board, "c", { w: 4, h: 2 });
    expect(find(next, "c")).toMatchObject({ x: 0, w: 4, h: 2 });
    expectValid(next);
    expect(find(resizeWidget(board, "b", { w: 0, h: 0 }), "b")).toMatchObject({ w: 1, h: 1 });
  });

  it("closes gaps sideways when tidying", () => {
    expect(tidy([at("a", 3, 0), at("b", 1, 1), at("c", 2, 1)])).toEqual([at("a", 0, 0), at("b", 1, 0), at("c", 2, 0)]);
  });

  it("closes the gap a removed widget leaves", () => {
    expect(find(removeWidget(board, "b"), "d")).toMatchObject({ x: 2, y: 0 });
  });
});

describe("the phone order", () => {
  it("follows the grid until it is changed by hand", () => {
    const layout = [{ i: "a", x: 2, y: 0, w: 2, h: 2 }, { i: "b", x: 0, y: 0, w: 1, h: 1 }];
    expect(order(withLayout(board.slice(0, 2), layout))).toBe("ba");

    const byHand = moveInOrder(board, "d", -1);
    expect(order(byHand)).toBe("abdc");
    expect(find(byHand, "d")).toEqual(find(board, "d"));
    expect(order(moveWidget(byHand, "b", "right"))).toBe("abdc");
    expect(order(addWidget(byHand, { widgetDefinitionId: "e", w: 1, h: 1 }))).toBe("abdce");
  });

  it("stops at both ends", () => {
    expect(moveInOrder(board, "a", -1)).toBe(board);
    expect(moveInOrder(board, "d", 1)).toBe(board);
  });
});

describe("saved and starting layouts", () => {
  const sizeOf = () => ({ w: 2, h: 1 });
  const row = (widgetDefinitionId: string, place: Partial<{ gridX: number; gridY: number; widthCols: number; heightRows: number }> = {}) => ({
    widgetDefinitionId,
    gridX: null,
    gridY: null,
    widthCols: null,
    heightRows: null,
    ...place,
  });

  it("packs rows that have no place yet", () => {
    expect(toArrangement([row("a"), row("b"), row("c")], sizeOf)).toEqual([at("a", 0, 0, 2), at("b", 2, 0, 2), at("c", 0, 1, 2)]);
  });

  it("keeps the saved phone order, and the first of two rows for one widget", () => {
    const place = (gridX: number) => ({ gridX, gridY: 0, widthCols: 1, heightRows: 1 });
    expect(order(toArrangement([row("b", place(1)), row("a", place(0)), row("b", place(2))], sizeOf))).toBe("ba");
  });

  it("brings a layout that is off the grid back, so that it can be saved", () => {
    const widgets = toArrangement(
      [row("a", { gridX: 10, gridY: 0, widthCols: 1, heightRows: 101 }), row("b", { gridX: 1, gridY: 2, widthCols: 6, heightRows: 1 })],
      sizeOf,
    );
    expectValid(widgets);
    expect(SaveDashboardLayoutRequestSchema.safeParse({ widgets }).success).toBe(true);
  });

  it.each(STARTING_LAYOUTS)("$name uses real widgets, once each, without gaps above", (layout) => {
    const known = DASHBOARD_WIDGET_DEFINITIONS.map((d) => d.id as string);
    const widgets = startingLayout(layout);
    expectValid(widgets);
    expect(widgets.every((w) => known.includes(w.widgetDefinitionId))).toBe(true);
    expect(new Set(widgets.map((w) => w.widgetDefinitionId)).size).toBe(layout.widgets.length);
    expect(tidy(widgets)).toEqual(widgets);
  });
});
