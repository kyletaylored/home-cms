import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { SaveDashboardLayoutRequestSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { db } from "@/lib/db/client";
import { dashboardLayouts, dashboardLayoutWidgets, dashboardWidgetDefinitions } from "@/lib/db/schema";
import { ensureLayoutId, resolveMemberId } from "@/lib/dashboard/layoutHelpers";
import { ErrorCodes } from "@/lib/api/errors";
import { err, ok } from "@/lib/api/response";

// Resolves the signed-in user's family_members row the same way other
// member-scoped routes do (e.g. calendar/view-preference). Also returns
// the full widget catalog alongside the member's current widgets, so the
// client can compute which widget types aren't on the layout yet (for the
// "Add widget" picker) without a second request.
export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const definitions = await db.select().from(dashboardWidgetDefinitions);
  const catalog = definitions.map((d) => ({
    id: d.id,
    label: d.label,
    defaultWidthCols: d.defaultWidthCols,
    defaultHeightRows: d.defaultHeightRows,
  }));

  const memberId = await resolveMemberId(authResult.user.id);
  if (!memberId) return ok({ widgets: [], catalog });

  const layout = await db.query.dashboardLayouts.findFirst({
    where: eq(dashboardLayouts.memberId, memberId),
  });
  if (!layout) return ok({ widgets: [], catalog });

  const layoutWidgets = await db.query.dashboardLayoutWidgets.findMany({
    where: eq(dashboardLayoutWidgets.layoutId, layout.id),
    orderBy: (w, { asc }) => asc(w.sortOrder),
  });
  const definitionsById = Object.fromEntries(definitions.map((d) => [d.id, d]));

  const widgets = layoutWidgets.map((w) => ({
    id: w.id,
    widgetDefinitionId: w.widgetDefinitionId,
    label: definitionsById[w.widgetDefinitionId]?.label ?? w.widgetDefinitionId,
    sortOrder: w.sortOrder,
    gridX: w.gridX,
    gridY: w.gridY,
    widthCols: w.widthCols,
    heightRows: w.heightRows,
    configJson: w.configJson,
  }));

  return ok({ layoutId: layout.id, widgets, catalog });
}

// Saves the whole dashboard at once, so the editor can undo and cancel without the server knowing. A widget type
// that stays keeps its row, and with it its settings (configJson); the others are added or removed.
export async function PUT(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const memberId = await resolveMemberId(authResult.user.id);
  if (!memberId) return err(ErrorCodes.NOT_FOUND, "No family member profile linked to this account", 404);

  const parsed = SaveDashboardLayoutRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);

  const definitions = await db.select({ id: dashboardWidgetDefinitions.id }).from(dashboardWidgetDefinitions);
  const known = new Set(definitions.map((d) => d.id));
  if (!parsed.data.widgets.every((w) => known.has(w.widgetDefinitionId))) {
    return err(ErrorCodes.VALIDATION_ERROR, "Unknown widget type", 400);
  }

  const layoutId = await ensureLayoutId(memberId);
  const saved = db.transaction((tx) => {
    const ofLayout = eq(dashboardLayoutWidgets.layoutId, layoutId);
    const existing = tx.select().from(dashboardLayoutWidgets).where(ofLayout).orderBy(dashboardLayoutWidgets.sortOrder).all();
    const kept = new Set<string>();
    for (const [sortOrder, widget] of parsed.data.widgets.entries()) {
      const place = { sortOrder, gridX: widget.x, gridY: widget.y, widthCols: widget.w, heightRows: widget.h };
      const row = existing.find((e) => e.widgetDefinitionId === widget.widgetDefinitionId);
      if (row) {
        tx.update(dashboardLayoutWidgets).set(place).where(eq(dashboardLayoutWidgets.id, row.id)).run();
        kept.add(row.id);
      } else {
        tx.insert(dashboardLayoutWidgets)
          .values({ id: randomUUID(), layoutId, widgetDefinitionId: widget.widgetDefinitionId, ...place })
          .run();
      }
    }
    const removed = existing.filter((e) => !kept.has(e.id)).map((e) => e.id);
    if (removed.length > 0) tx.delete(dashboardLayoutWidgets).where(inArray(dashboardLayoutWidgets.id, removed)).run();
    return tx.select().from(dashboardLayoutWidgets).where(ofLayout).orderBy(dashboardLayoutWidgets.sortOrder).all();
  });

  return ok({
    layoutId,
    widgets: saved.map(({ id, widgetDefinitionId, sortOrder, gridX, gridY, widthCols, heightRows, configJson }) => ({
      id,
      widgetDefinitionId,
      sortOrder,
      gridX,
      gridY,
      widthCols,
      heightRows,
      configJson,
    })),
  });
}
