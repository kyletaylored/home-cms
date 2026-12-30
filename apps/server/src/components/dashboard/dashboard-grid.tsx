"use client";

import { type ReactNode, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { GridLayout } from "react-grid-layout";
import { Pencil } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { STARTING_LAYOUTS, startingLayout, toArrangement, type Arrangement } from "@/lib/dashboard/arrange";
import type { Poll, UnifiedCalendarItem, MemberBalance } from "@home-cms/shared";
import type { ChoreBoardItem } from "@/lib/chores/getChoreBoard";
import type { Forecast } from "@/lib/weather/getForecast";
import type { getActiveListsWithItems } from "@/lib/lists/getListsWithItems";
import type { UpcomingBirthday } from "@/lib/family/getUpcomingBirthdays";
import { DashboardEditor } from "./dashboard-editor";
import { gridConfig, toGridLayout, useContainerWidth } from "./grid-frame";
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
import { NutritionWidget } from "./widgets/nutrition-widget";
import { LeaderboardWidget } from "./widgets/leaderboard-widget";
import { PollWidget } from "./widgets/poll-widget";
import type { PollViewer } from "@/components/poll-card";
import type { FoodGroupProgress } from "@/lib/planner/nutrition";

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
  poll: Poll | null;
  nutrition: FoodGroupProgress[];
  viewer: PollViewer;
  timeZone: string;
  /** Whether the viewer can open admin pages such as /settings. */
  isAdmin?: boolean;
  /** Hides widget editing and blocks removing widgets on a shared kiosk screen. */
  isKiosk?: boolean;
}

// The seam a dynamic layout snaps into: adding a widget type is a registry
// entry, not a page rewrite. Each entry gets the full dashboard data plus
// its own row (id/configJson), which list_preview needs to read and write its own configJson via PATCH.
const WIDGET_REGISTRY: Record<string, (data: DashboardData, row: Pick<DashboardWidgetRow, "id" | "configJson">) => React.ReactNode> = {
  calendar_summary: (data) => <CalendarSummaryWidget items={data.calendarItems} today={data.today} members={data.members} />,
  upcoming_chores: (data) => <UpcomingChoresWidget board={data.choreBoard} members={data.members} />,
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
  poll: (data) => <PollWidget poll={data.poll} members={data.members} viewer={data.viewer} timeZone={data.timeZone} />,
  nutrition: (data) => <NutritionWidget groups={data.nutrition} />,
};

const NARROW_BREAKPOINT_PX = 640; // matches Tailwind's `sm`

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

export function DashboardGrid({
  widgets,
  catalog,
  children,
  ...data
}: DashboardData & {
  widgets: DashboardWidgetRow[];
  catalog: DashboardCatalogEntry[];
  /** Shown between the page's title and the widgets. */
  children?: ReactNode;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [rows, setRows] = useState(widgets);
  // New server data (KeepFresh, or the refresh after saving) may hold a change made on another device.
  const [seenWidgets, setSeenWidgets] = useState(widgets);
  if (widgets !== seenWidgets) {
    setSeenWidgets(widgets);
    setRows(widgets);
  }
  const [editing, setEditing] = useState(false);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  const { ref: containerRef, width: containerWidth } = useContainerWidth();
  const isNarrow = useIsNarrowViewport();
  const canEdit = editing && !data.isKiosk;

  // Someone who got a login since the last restart has no dashboard yet (provisionDefaultLayouts), so show the standard one.
  const isFallback = rows.length === 0;
  const arrangement = useMemo(() => {
    if (isFallback) return startingLayout(STARTING_LAYOUTS[0]!);
    const sizes = new Map(catalog.map((c) => [c.id, { w: c.defaultWidthCols, h: c.defaultHeightRows }]));
    return toArrangement(rows, (id) => sizes.get(id) ?? { w: 1, h: 1 });
  }, [rows, catalog, isFallback]);
  const shown = arrangement.filter((widget) => WIDGET_REGISTRY[widget.widgetDefinitionId]);

  useEffect(() => {
    if (wasEditing.current && !canEdit) editButtonRef.current?.focus();
    wasEditing.current = canEdit;
  }, [canEdit]);

  function renderWidget(widgetDefinitionId: string) {
    const row = rows.find((r) => r.widgetDefinitionId === widgetDefinitionId);
    return WIDGET_REGISTRY[widgetDefinitionId]?.(data, row ?? { id: widgetDefinitionId, configJson: null }) ?? null;
  }

  async function save(next: Arrangement) {
    const res = await fetch("/api/dashboard/layout", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ widgets: next }),
    }).catch(() => null);
    const json = res?.ok ? await res.json().catch(() => null) : null;
    if (!json?.data) {
      toast({ title: "Couldn't save your dashboard", description: "Your changes are still here. Try again.", variant: "destructive" });
      return;
    }
    setRows(json.data.widgets);
    setEditing(false);
    router.refresh(); // a new widget may need data that wasn't loaded for the old layout
  }

  const date = new Date(`${data.today}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

  if (canEdit) {
    return (
      <>
      <PageHeader title="Home" description={date} />
      {children && <div className="mb-6">{children}</div>}
      <DashboardEditor
        initial={shown}
        catalog={catalog.filter((entry) => WIDGET_REGISTRY[entry.id])}
        isNarrow={isNarrow}
        renderWidget={renderWidget}
        onSave={save}
        onCancel={() => setEditing(false)}
      />
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="Home"
        description={date}
        actions={
          !data.isKiosk && (
            <Button ref={editButtonRef} variant="outline" size="lg" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" />
              Edit widgets
            </Button>
          )
        }
      />
      {children && <div className="mb-6">{children}</div>}

      {isFallback || isNarrow ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {shown.map((widget) => (
            <div key={widget.widgetDefinitionId}>{renderWidget(widget.widgetDefinitionId)}</div>
          ))}
        </div>
      ) : (
        <div ref={containerRef}>
          {containerWidth > 0 && (
            <GridLayout
              layout={toGridLayout(shown)}
              width={containerWidth}
              gridConfig={gridConfig()}
              dragConfig={{ enabled: false }}
              resizeConfig={{ enabled: false }}
              autoSize
            >
              {shown.map((widget) => (
                // Each widget card pins its header and scrolls only its body inside this bounded cell.
                <div key={widget.widgetDefinitionId} className="relative h-full">
                  {renderWidget(widget.widgetDefinitionId)}
                </div>
              ))}
            </GridLayout>
          )}
        </div>
      )}
    </div>
  );
}
