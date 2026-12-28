import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { childActsForOther } from "@/lib/auth/child-access";
import { requireAuth } from "@/lib/auth/middleware";
import { db } from "@/lib/db/client";
import { kidsPicks } from "@/lib/db/schema";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const existing = await db.query.kidsPicks.findFirst({
    where: eq(kidsPicks.id, params.id),
  });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Pick not found", 404);

  if (await childActsForOther(authResult.user, existing.memberId)) {
    return err(ErrorCodes.FORBIDDEN, "You can only remove your own picks", 403);
  }

  await db.delete(kidsPicks).where(eq(kidsPicks.id, params.id));
  return ok({});
}
