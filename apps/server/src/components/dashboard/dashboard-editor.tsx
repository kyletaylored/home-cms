"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { GridLayout, type Layout } from "react-grid-layout";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, LayoutTemplate, Plus, Redo2, Rows3, Trash2, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { FilterChip } from "@/components/ui/filter-chip";
import { cn } from "@/lib/utils";
import {
  STARTING_LAYOUTS,
  WIDGET_SIZES,
  addWidget,
  moveInOrder,
  moveWidget,
  removeWidget,
  resizeWidget,
  sameArrangement,
  sizeLabel,
  startingLayout,
  tidy,
  withLayout,
  type Arrangement,
  type Direction,
} from "@/lib/dashboard/arrange";
import { useHistory } from "@/lib/dashboard/use-history";
import { gridConfig, toGridLayout, useContainerWidth } from "./grid-frame";
import { WidgetGallery } from "./widget-gallery";
import type { DashboardCatalogEntry } from "./dashboard-grid";

const ARROWS: Record<string, Direction> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
const MOVES = [
  ["left", ArrowLeft],
  ["right", ArrowRight],
  ["up", ArrowUp],
  ["down", ArrowDown],
] as const;
const GROW: Record<Direction, [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

/**
 * Arranges the dashboard. Nothing reaches the server until Done, so every change can be undone and Cancel drops them all.
 * On a phone, where widgets are stacked, it changes their order instead of the grid.
 */
export function DashboardEditor({
  initial,
  catalog,
  isNarrow,
  renderWidget,
  onSave,
  onCancel,
}: {
  initial: Arrangement;
  catalog: DashboardCatalogEntry[];
  isNarrow: boolean;
  renderWidget: (widgetDefinitionId: string) => React.ReactNode;
  onSave: (widgets: Arrangement) => Promise<void>;
  onCancel: () => void;
}) {
  const { present: widgets, canUndo, canRedo, set, undo, redo } = useHistory(initial, sameArrangement);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const { ref: containerRef, width } = useContainerWidth();
  const barRef = useRef<HTMLDivElement>(null);
  const refocus = useRef<string | null>(null);
  const justAdded = useRef<string | null>(null);
  // Not a ref on each widget: the grid puts its own there.
  const itemOf = (id: string | null) =>
    id ? barRef.current?.parentElement?.querySelector<HTMLElement>(`[data-widget="${id}"]`) : null;

  const labelOf = (id: string) => catalog.find((entry) => entry.id === id)?.label ?? id;
  const available = catalog.filter((entry) => !widgets.some((widget) => widget.widgetDefinitionId === entry.id));
  const selected = widgets.find((widget) => widget.widgetDefinitionId === selectedId);
  const isLast = widgets.length === 1;

  // The Edit widgets button is gone, so keep the keyboard here.
  useEffect(() => barRef.current?.focus(), []);

  // A widget that changes place in the order is moved in the page, which drops its focus.
  useLayoutEffect(() => {
    const element = itemOf(refocus.current);
    if (!element) return;
    refocus.current = null;
    element.focus({ preventScroll: true });
    element.scrollIntoView({ block: "nearest" });
  });

  const stepBack = useCallback(() => {
    undo();
    setAnnouncement("Undone");
  }, [undo]);
  const stepForward = useCallback(() => {
    redo();
    setAnnouncement("Redone");
  }, [redo]);

  useEffect(() => {
    if (saving) return;
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || document.querySelector('[role="dialog"]')) return;
      const key = event.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      event.preventDefault();
      if (key === "y" || event.shiftKey) stepForward();
      else stepBack();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [saving, stepBack, stepForward]);

  function describe(next: Arrangement, id: string) {
    const place = next.find((widget) => widget.widgetDefinitionId === id);
    if (!place) return;
    setAnnouncement(`${labelOf(id)}, ${place.w} wide and ${place.h} high, column ${place.x + 1}, row ${place.y + 1}`);
  }

  /** Returns whether anything changed: a widget at the edge stays where it is. */
  function change(id: string, update: (current: Arrangement) => Arrangement) {
    const next = update(widgets);
    if (sameArrangement(next, widgets)) return false;
    set(() => next);
    describe(next, id);
    return true;
  }

  function remove(id: string) {
    if (isLast) return;
    set((current) => removeWidget(current, id));
    setSelectedId(null);
    setAnnouncement(`${labelOf(id)} removed`);
    barRef.current?.focus();
  }

  function handleItemKey(event: React.KeyboardEvent, id: string) {
    if (event.target !== event.currentTarget || event.ctrlKey || event.metaKey || event.altKey) return;
    const direction = ARROWS[event.key];
    if (direction) {
      event.preventDefault();
      const changed = change(id, (current) => {
        if (!event.shiftKey) return moveWidget(current, id, direction);
        const widget = current.find((entry) => entry.widgetDefinitionId === id)!;
        const [dw, dh] = GROW[direction];
        return resizeWidget(current, id, { w: widget.w + dw, h: widget.h + dh });
      });
      if (changed) refocus.current = id;
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      remove(id);
    }
  }

  async function save() {
    setSaving(true);
    try {
      await onSave(widgets);
    } finally {
      setSaving(false);
    }
  }

  const drop = (layout: Layout) => set((current) => withLayout(current, layout));

  return (
    // Wide enough that the bar doesn't cover the tap area of the Remove buttons below it.
    <div className="space-y-5">
      <div
        ref={barRef}
        tabIndex={-1}
        role="group"
        aria-label="Edit widgets"
        className="sticky top-2 z-10 space-y-2 rounded-lg border bg-card p-2 focus:outline-none"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-2" inert={saving}>
            <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
              <Plus aria-hidden />
              Add widget
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <LayoutTemplate aria-hidden />
                  Start from
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {STARTING_LAYOUTS.map((layout) => (
                  <DropdownMenuItem
                    key={layout.id}
                    onSelect={() => {
                      set(() => startingLayout(layout).filter((w) => catalog.some((entry) => entry.id === w.widgetDefinitionId)));
                      setSelectedId(null);
                      setAnnouncement(`${layout.name} layout`);
                    }}
                  >
                    {layout.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            {!isNarrow && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  set(tidy);
                  setAnnouncement("Gaps closed");
                }}
              >
                <Rows3 aria-hidden />
                Tidy up
              </Button>
            )}
            {/* Not disabled: a button that turns itself off loses the keyboard's place. */}
            <Button
              variant="ghost"
              size="icon"
              className="h-8 aria-disabled:opacity-50"
              onClick={canUndo ? stepBack : undefined}
              aria-disabled={!canUndo}
              aria-label="Undo"
            >
              <Undo2 aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 aria-disabled:opacity-50"
              onClick={canRedo ? stepForward : undefined}
              aria-disabled={!canRedo}
              aria-label="Redo"
            >
              <Redo2 aria-hidden />
            </Button>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onCancel} disabled={saving}>
              Cancel
            </Button>
            <Button size="sm" onClick={save} loading={saving}>
              <Check aria-hidden />
              Done
            </Button>
          </div>
        </div>
        {!isNarrow && (
          <div className="flex min-h-9 flex-wrap items-center gap-2 border-t pt-2" inert={saving}>
            {selected ? (
              <>
                <span className="text-sm font-medium">{labelOf(selected.widgetDefinitionId)}</span>
                <div role="group" aria-label="Size, columns by rows" className="flex flex-wrap items-center gap-1">
                  {WIDGET_SIZES.map((size) => (
                    <FilterChip
                      key={sizeLabel(size)}
                      pressed={selected.w === size.w && selected.h === size.h}
                      onPressedChange={() => change(selected.widgetDefinitionId, (c) => resizeWidget(c, selected.widgetDefinitionId, size))}
                    >
                      {sizeLabel(size)}
                    </FilterChip>
                  ))}
                </div>
                <div role="group" aria-label="Move" className="flex items-center">
                  {MOVES.map(([direction, Icon]) => (
                    <Button
                      key={direction}
                      variant="ghost"
                      size="icon"
                      aria-label={`Move ${labelOf(selected.widgetDefinitionId)} ${direction}`}
                      onClick={() => change(selected.widgetDefinitionId, (c) => moveWidget(c, selected.widgetDefinitionId, direction))}
                    >
                      <Icon aria-hidden />
                    </Button>
                  ))}
                </div>
                <Button variant="ghost" size="sm" onClick={() => remove(selected.widgetDefinitionId)} disabled={isLast}>
                  <Trash2 aria-hidden />
                  Remove
                </Button>
              </>
            ) : (
              <p className="px-1 text-sm text-muted-foreground">Drag a widget to move it, or select it to see its sizes and move buttons</p>
            )}
          </div>
        )}
      </div>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      <p id="widget-keys" className="sr-only">
        Arrow keys move the widget, Shift and an arrow key changes its size, and Delete removes it
      </p>

      {isNarrow ? (
        <ol className="space-y-2" inert={saving}>
          {widgets.map(({ widgetDefinitionId: id }, i) => (
            <li key={id} className="flex items-center gap-1 rounded-lg border bg-card py-2 pl-4 pr-2">
              <span className="min-w-0 flex-1 truncate text-sm">{labelOf(id)}</span>
              {([-1, 1] as const).map((by) => (
                <Button
                  key={by}
                  variant="ghost"
                  size="icon"
                  aria-disabled={by === -1 ? i === 0 : i === widgets.length - 1}
                  className="aria-disabled:opacity-50"
                  aria-label={`Move ${labelOf(id)} ${by === -1 ? "up" : "down"}`}
                  onClick={() => {
                    const next = moveInOrder(widgets, id, by);
                    if (next === widgets) return;
                    set(() => next);
                    setAnnouncement(`${labelOf(id)} is number ${i + 1 + by}`);
                  }}
                >
                  {by === -1 ? <ArrowUp aria-hidden /> : <ArrowDown aria-hidden />}
                </Button>
              ))}
              <Button variant="ghost" size="icon" aria-label={`Remove ${labelOf(id)}`} onClick={() => remove(id)} disabled={isLast}>
                <Trash2 aria-hidden />
              </Button>
            </li>
          ))}
        </ol>
      ) : (
        <div ref={containerRef} inert={saving}>
          {width > 0 && (
            <GridLayout
              layout={toGridLayout(widgets)}
              width={width}
              gridConfig={gridConfig()}
              // Without `cancel`, dragging claims the touch and a tap on Remove never becomes a click.
              dragConfig={{ enabled: true, cancel: "button" }}
              resizeConfig={{ enabled: true }}
              autoSize
              onDragStop={drop}
              onResizeStop={drop}
            >
              {widgets.map(({ widgetDefinitionId: id, w, h }) => (
                <div
                  key={id}
                  data-widget={id}
                  tabIndex={0}
                  role="group"
                  aria-label={`${labelOf(id)}, ${w} wide and ${h} high`}
                  aria-describedby="widget-keys"
                  onFocus={() => setSelectedId(id)}
                  onPointerDown={() => setSelectedId(id)}
                  onKeyDown={(event) => handleItemKey(event, id)}
                  className={cn(
                    "relative h-full cursor-grab rounded-lg ring-2 focus-visible:outline-none active:cursor-grabbing",
                    id === selectedId ? "ring-primary" : "ring-transparent hover:ring-border",
                  )}
                >
                  {!isLast && (
                    <button
                      type="button"
                      onClick={() => remove(id)}
                      // Selecting the widget first would add a row to the toolbar and move this button away from the click.
                      onPointerDown={(e) => e.stopPropagation()}
                      onFocus={(e) => e.stopPropagation()}
                      aria-label={`Remove ${labelOf(id)}`}
                      className="absolute -right-2 -top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 after:absolute after:-right-2 after:-top-2 after:size-(--touch-target) after:content-['']"
                    >
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  )}
                  {/* Links and buttons inside would get in the way of dragging and selecting. */}
                  <div className="h-full" inert>
                    {renderWidget(id)}
                  </div>
                </div>
              ))}
            </GridLayout>
          )}
        </div>
      )}

      <WidgetGallery
        open={adding}
        onOpenChange={setAdding}
        available={available}
        renderWidget={renderWidget}
        onClosed={(event) => {
          const added = itemOf(justAdded.current);
          justAdded.current = null;
          if (!added) return;
          event.preventDefault();
          added.focus({ preventScroll: true });
          added.scrollIntoView({ block: "center" });
        }}
        onAdd={(entry) => {
          const size = { w: entry.defaultWidthCols, h: entry.defaultHeightRows };
          set((current) => addWidget(current, { widgetDefinitionId: entry.id, ...size }));
          setAnnouncement(`${entry.label} added`);
          setSelectedId(entry.id);
          justAdded.current = entry.id;
          setAdding(false);
        }}
      />
    </div>
  );
}
