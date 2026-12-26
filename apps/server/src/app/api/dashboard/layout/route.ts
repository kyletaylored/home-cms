import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { requireAuthOrDevice } from "@/lib/auth/middleware";
import { db } from "@/lib/db/client";
import { dashboardLayouts, dashboardLayoutWidgets, dashboardWidgetDefinitions } from "@/lib/db/schema";
import { resolveMemberId } from "@/lib/dashboard/layoutHelpers";
import { ok } from "@/lib/api/response";

// Resolves the signed-in user's family_members row the same way other
// member-scoped routes do (e.g. calendar/view-preference). Also returns
// the full widget catalog alongside the member's current widgets, so the
// client can compute which widget types aren't on the layout yet (for the
// "Add widget" picker) without a second request.
export async function GET(request: NextRequest) {
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const definitions = await db.select().from(dashboardWidgetDefinitions);
  const catalog = definitions.map((d) => ({
    id: d.id,
    label: d.label,
    defaultWidthCols: d.defaultWidthCols,
    defaultHeightRows: d.defaultHeightRows,
  }));

  if (authResult.kind === "device") return ok({ widgets: [], catalog });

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
