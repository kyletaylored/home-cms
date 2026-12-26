import { type NextRequest } from "next/server";
import { requireAuthOrDevice } from "@/lib/auth/middleware";
import { db } from "@/lib/db/client";
import { familyMembers } from "@/lib/db/schema";
import { getChoreBoard } from "@/lib/chores/getChoreBoard";
import { ok } from "@/lib/api/response";

// Mobile has no server-side rendering of its own, so it needs the same
// due-today + completion-status computation the web page gets for free as
// a Server Component — this is that, over the wire.
export async function GET(request: NextRequest) {
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const [items, members] = await Promise.all([getChoreBoard(), db.select().from(familyMembers)]);
  return ok({ items, members });
}
