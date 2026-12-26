"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { GridLayout, type Layout, type LayoutItem } from "react-grid-layout";
import { Pencil, Check, X, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { UnifiedCalendarItem, MemberBalance } from "@home-cms/shared";
import type { ChoreBoardItem } from "@/lib/chores/getChoreBoard";
import type { Forecast } from "@/lib/weather/getForecast";
import type { getActiveListsWithItems } from "@/lib/lists/getListsWithItems";
import type { UpcomingBirthday } from "@/lib/family/getUpcomingBirthdays";
import { useIsPairedScreen } from "@/components/screen-mode";
import { CalendarSummaryWidget } from "./widgets/calendar-summary-widget";
import { ClockWidget } from "./widgets/clock-widget";
import { WeatherWidget } from "./widgets/weather-widget";
import { UpcomingChoresWidget } from "./widgets/upcoming-chores-widget";
import { MealPreviewWidget } from "./widgets/meal-preview-widget";
import { FamilyBalancesWidget } from "./widgets/family-balances-widget";
import { CalendarMonthWidget } from "./widgets/calendar-month-widget";
import { MemberScheduleWidget } from "./widgets/member-schedule-widget";
import { TasksTodayWidget } from "./widgets/tasks-today-widget";
import { ListPreviewWidget } from "./widgets/list-preview-widget";
import { BirthdaysWidget } from "./widgets/birthdays-widget";
import { LeaderboardWidget } from "./widgets/leaderboard-widget";

export interface DashboardWidgetRow {
  id: string;
  widgetDefinitionId: string;
  sortOrder: number;
  gridX: number | null;
  gridY: number | null;
  widthCols: number | null;
  heightRows: number | null;
  configJson: string | null;
}

export interface DashboardCatalogEntry {
  id: string;
  label: string;
  defaultWidthCols: number;
  defaultHeightRows: number;
}

interface DashboardData {
  calendarItems: UnifiedCalendarItem[];
  overdueTasks: UnifiedCalendarItem[];
  monthItems: UnifiedCalendarItem[] | null;
  today: string;
  choreBoard: ChoreBoardItem[];
  forecast: Forecast | null;
  members: Array<{ id: string; name: string; avatarColor: string | null }>;
  balances: MemberBalance[];
  lists: Awaited<ReturnType<typeof getActiveListsWithItems>>;
  birthdays: UpcomingBirthday[];
  /** Whether the viewer can open admin pages such as /settings. */
  isAdmin?: boolean;
  /** Hides widget editing and blocks removing widgets on a shared kiosk screen. */
  isKiosk?: boolean;
}

// The seam a dynamic layout snaps into: adding a widget type is a registry
// entry, not a page rewrite. Each entry gets the full dashboard data plus
// its own row (id/configJson) — the row is what list_preview needs to read
///write its own configJson via PATCH.
const WIDGET_REGISTRY: Record<string, (data: DashboardData, row: DashboardWidgetRow) => React.ReactNode> = {
  calendar_summary: (data) => <CalendarSummaryWidget items={data.calendarItems} today={data.today} />,
  upcoming_chores: (data) => <UpcomingChoresWidget board={data.choreBoard} />,
  clock: () => <ClockWidget />,
  weather: (data) => <WeatherWidget forecast={data.forecast} isAdmin={data.isAdmin ?? false} />,
  meal_preview: (data) => <MealPreviewWidget items={data.calendarItems} today={data.today} />,
  family_balances: (data) => <FamilyBalancesWidget members={data.members} balances={data.balances} />,
  calendar_month: (data) => (
    <CalendarMonthWidget items={data.monthItems ?? []} today={data.today} members={data.members} />
  ),
  member_schedule: (data) => (
    <MemberScheduleWidget items={data.calendarItems} today={data.today} members={data.members} />
  ),
  tasks_today: (data) => (
    <TasksTodayWidget
      items={[...data.overdueTasks, ...data.calendarItems]}
      today={data.today}
      members={data.members}
    />
  ),
  list_preview: (data, row) => <ListPreviewWidget widgetId={row.id} configJson={row.configJson} lists={data.lists} />,
  birthdays: (data) => <BirthdaysWidget birthdays={data.birthdays} />,
  leaderboard: (data) => <LeaderboardWidget members={data.members} balances={data.balances} />,
};

// A brand-new login-linked member who hasn't hit a server restart yet (so
// provisionDefaultLayouts() hasn't run for them) would otherwise see an
// empty dashboard — fall back to the same fixed default order rather than
// nothing. Fallback rows render as a static (non-interactive) stacked list,
// same as the narrow-viewport fallback below, since there's no real layout
// row to persist positions against yet.
const FALLBACK_WIDGETS: DashboardWidgetRow[] = [
  { id: "fallback-calendar_summary", widgetDefinitionId: "calendar_summary", sortOrder: 0, gridX: null, gridY: null, widthCols: null, heightRows: null, configJson: null },
  { id: "fallback-upcoming_chores", widgetDefinitionId: "upcoming_chores", sortOrder: 1, gridX: null, gridY: null, widthCols: null, heightRows: null, configJson: null },
  { id: "fallback-clock", widgetDefinitionId: "clock", sortOrder: 2, gridX: null, gridY: null, widthCols: null, heightRows: null, configJson: null },
  { id: "fallback-weather", widgetDefinitionId: "weather", sortOrder: 3, gridX: null, gridY: null, widthCols: null, heightRows: null, configJson: null },
];

const COLS = 4;
const ROW_HEIGHT = 140;

/** Text grows on big screens (globals.css), so the rows grow with it. Only called once the grid has a width. */
const rootScale = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
const NARROW_BREAKPOINT_PX = 640; // matches Tailwind's `sm`

// Simple left-to-right, wrap-at-COLS shelf packing for widgets that predate
// react-grid-layout (null gridX/gridY/widthCols/heightRows) — a one-time
// layout computed in sortOrder order, persisted back on the next render via
// the self-heal effect below so it only ever runs once per member.
function autoPackLayout(rows: DashboardWidgetRow[], catalogById: Record<string, DashboardCatalogEntry>): LayoutItem[] {
  let x = 0;
  let y = 0;
  let rowMaxHeight = 0;
  const layout: LayoutItem[] = [];
  for (const row of rows) {
    const w = row.widthCols ?? catalogById[row.widgetDefinitionId]?.defaultWidthCols ?? 1;
    const h = row.heightRows ?? catalogById[row.widgetDefinitionId]?.defaultHeightRows ?? 1;
    if (x + w > COLS) {
      x = 0;
      y += rowMaxHeight;
      rowMaxHeight = 0;
    }
    layout.push({ i: row.id, x, y, w, h });
    x += w;
    rowMaxHeight = Math.max(rowMaxHeight, h);
  }
  return layout;
}

function useContainerWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

// useSyncExternalStore with a server snapshot of `false`: hydration renders the same tree as the server (wide),
// then React re-renders with the real media query. Reading matchMedia in a useState initializer made the first
// client render differ from the server's on phones (React hydration error #418).
const NARROW_QUERY = `(max-width: ${NARROW_BREAKPOINT_PX - 1}px)`;
function subscribeNarrow(onChange: () => void) {
  const mq = window.matchMedia(NARROW_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
function useIsNarrowViewport() {
  return useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW_QUERY).matches,
    () => false,
  );
}

// Widgets added before react-grid-layout existed have null gridX/gridY/
// widthCols/heightRows — heal them into real coordinates up front (a pure
// computation, safe to run in a useState initializer) rather than in an
// effect that would need to call setState.
function healRows(rows: DashboardWidgetRow[], catalogById: Record<string, DashboardCatalogEntry>): DashboardWidgetRow[] {
  const needsHeal = rows.some((r) => r.gridX === null || r.gridY === null || r.widthCols === null || r.heightRows === null);
  if (!needsHeal) return rows;
  const packed = autoPackLayout(rows, catalogById);
  return rows.map((row) => {
    const p = packed.find((l) => l.i === row.id);
    return p ? { ...row, gridX: p.x, gridY: p.y, widthCols: p.w, heightRows: p.h } : row;
  });
}

export function DashboardGrid({
  widgets,
  catalog,
  ...data
}: DashboardData & { widgets: DashboardWidgetRow[]; catalog: DashboardCatalogEntry[] }) {
  const catalogById = useMemo(() => Object.fromEntries(catalog.map((c) => [c.id, c])), [catalog]);
  const [rows, setRows] = useState<DashboardWidgetRow[]>(() =>
    widgets.length > 0 ? healRows(widgets, catalogById) : FALLBACK_WIDGETS,
  );
  const [hasRealLayout, setHasRealLayout] = useState(widgets.length > 0);
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const { ref: containerRef, width: containerWidth } = useContainerWidth();
  const isNarrow = useIsNarrowViewport();
  // Fires once on mount: if the initial widgets needed healing, push the
  // now-healed positions to the server — no setState here, `rows` is
  // already correct by the time this runs (computed in the initializer
  // above), this just syncs that already-settled state to the API.
  const neededHealOnMount = useRef(
    widgets.length > 0 && widgets.some((r) => r.gridX === null || r.gridY === null || r.widthCols === null || r.heightRows === null),
  );

  const isFallback = !hasRealLayout;
  const isKiosk = data.isKiosk ?? false;
  const canEdit = editing && !isKiosk;
  const rowsById = useMemo(() => Object.fromEntries(rows.map((r) => [r.id, r])), [rows]);
  const availableToAdd = catalog.filter((c) => !rows.some((r) => r.widgetDefinitionId === c.id));

  const layout: LayoutItem[] = useMemo(
    () =>
      rows.map((r) => ({
        i: r.id,
        x: r.gridX ?? 0,
        y: r.gridY ?? 0,
        w: r.widthCols ?? catalogById[r.widgetDefinitionId]?.defaultWidthCols ?? 1,
        h: r.heightRows ?? catalogById[r.widgetDefinitionId]?.defaultHeightRows ?? 1,
      })),
    [rows, catalogById],
  );

  async function persistLayout(nextLayout: Layout) {
    if (isFallback || isKiosk) return; // nothing real to persist until a layout row exists
    setRows((prev) =>
      prev.map((row) => {
        const entry = nextLayout.find((l) => l.i === row.id);
        return entry ? { ...row, gridX: entry.x, gridY: entry.y, widthCols: entry.w, heightRows: entry.h } : row;
      }),
    );
    await fetch("/api/dashboard/layout/reorder", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ layout: nextLayout.map((l) => ({ id: l.i, x: l.x, y: l.y, w: l.w, h: l.h })) }),
    }).catch(() => {});
  }

  const isScreen = useIsPairedScreen();
  useEffect(() => {
    if (neededHealOnMount.current && !isScreen) {
      // Consume the flag so a remount/Strict Mode re-run can't write again.
      neededHealOnMount.current = false;
      fetch("/api/dashboard/layout/reorder", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ layout: layout.map((l) => ({ id: l.i, x: l.x, y: l.y, w: l.w, h: l.h })) }),
      }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refetchLayout() {
    const res = await fetch("/api/dashboard/layout");
    if (!res.ok) return;
    const json = await res.json();
    if (json.data?.widgets?.length > 0) {
      setRows(json.data.widgets);
      setHasRealLayout(true);
    }
  }

  async function handleRemove(id: string) {
    if (isKiosk) return;
    setBusy(true);
    const res = await fetch(`/api/dashboard/layout/widgets/${encodeURIComponent(id)}`, { method: "DELETE" });
    setBusy(false);
    if (res.ok) setRows((prev) => prev.filter((r) => r.id !== id));
  }

  async function handleAdd(widgetDefinitionId: string) {
    if (isKiosk) return;
    setBusy(true);
    const res = await fetch("/api/dashboard/layout/widgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ widgetDefinitionId }),
    });
    setBusy(false);
    if (!res.ok) return;
    if (isFallback) {
      await refetchLayout();
    } else {
      const json = await res.json();
      setRows((prev) => [
        ...prev,
        {
          id: json.data.id,
          widgetDefinitionId: json.data.widgetDefinitionId,
          sortOrder: json.data.sortOrder,
          gridX: json.data.gridX,
          gridY: json.data.gridY,
          widthCols: json.data.widthCols,
          heightRows: json.data.heightRows,
          configJson: null,
        },
      ]);
    }
    setPicking(false);
  }

  const sortedRows = [...rows].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="space-y-3">
      {!isKiosk && (
        <div className="flex items-center justify-end gap-2">
          {canEdit && (
            <div className="relative">
              <Button variant="outline" size="sm" onClick={() => setPicking((p) => !p)} disabled={busy}>
                <Plus className="h-4 w-4" />
                Add widget
              </Button>
              {picking && (
                <div className="absolute right-0 top-full z-20 mt-2 w-56 rounded-md border border-border bg-card p-2 shadow-sm">
                  {availableToAdd.length === 0 ? (
                    <p className="p-2 text-xs text-muted-foreground">All widgets are already on your dashboard</p>
                  ) : (
                    availableToAdd.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => handleAdd(entry.id)}
                        disabled={busy}
                        className="block min-h-(--touch-target) w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-secondary"
                      >
                        {entry.label}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
          <Button variant={canEdit ? "default" : "outline"} size="sm" onClick={() => setEditing((e) => !e)}>
            {canEdit ? (
              <>
                <Check className="h-4 w-4" />
                Done
              </>
            ) : (
              <>
                <Pencil className="h-4 w-4" />
                Edit widgets
              </>
            )}
          </Button>
        </div>
      )}

      {isFallback || isNarrow ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {sortedRows.map((row) => {
            const render = WIDGET_REGISTRY[row.widgetDefinitionId];
            if (!render) return null;
            return <div key={row.id}>{render(data, row)}</div>;
          })}
        </div>
      ) : (
        <div ref={containerRef}>
          {containerWidth > 0 && (
            <GridLayout
              layout={layout}
              width={containerWidth}
              gridConfig={{ cols: COLS, rowHeight: ROW_HEIGHT * rootScale(), margin: [16, 16], containerPadding: [0, 0] }}
              // Without `cancel`, dragging claims the touch and a tap on Remove or a task label never becomes a click.
              dragConfig={{ enabled: canEdit, cancel: "button, a, input, select, label" }}
              resizeConfig={{ enabled: canEdit }}
              autoSize
              onDragStop={(nextLayout) => persistLayout(nextLayout)}
              onResizeStop={(nextLayout) => persistLayout(nextLayout)}
            >
              {layout.map((item) => {
                const row = rowsById[item.i];
                if (!row) return null;
                const render = WIDGET_REGISTRY[row.widgetDefinitionId];
                if (!render) return null;
                return (
                  <div
                    key={item.i}
                    className={canEdit ? "relative h-full ring-2 ring-transparent hover:ring-border" : "relative h-full"}
                  >
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleRemove(row.id)}
                        aria-label={`Remove ${catalogById[row.widgetDefinitionId]?.label ?? "widget"}`}
                        className="absolute -right-2 -top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90 after:absolute after:-right-2 after:-top-2 after:size-(--touch-target) after:content-['']"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                    {/* Each widget card pins its header and scrolls only its body inside this bounded cell. */}
                    <div className="h-full">{render(data, row)}</div>
                  </div>
                );
              })}
            </GridLayout>
          )}
        </div>
      )}
    </div>
  );
}
