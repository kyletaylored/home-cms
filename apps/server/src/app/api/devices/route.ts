import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { CreateDeviceSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { createPendingDevice, listDevices } from "@/lib/auth/devices";
import { db } from "@/lib/db/client";
import { familyMembers } from "@/lib/db/schema";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

function resolveRequestOrigin(request: NextRequest): string {
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host");
  if (host) {
    const proto = forwardedProto || (new URL(request.url).protocol.replace(":", "") || "http");
    return `${proto}://${host}`;
  }
  return new URL(request.url).origin;
}

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const items = await listDevices();
  return ok(items);
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const body = await request.json().catch(() => null);
  const parsed = CreateDeviceSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, "Enter a valid screen name", 400);
  }

  const member = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.userId, authResult.user.id),
    columns: { id: true, name: true },
  });

  const created = createPendingDevice({
    name: parsed.data.name,
    addedByMemberId: member?.id ?? null,
    addedByName: member?.name ?? null,
  });

  const origin = resolveRequestOrigin(request);
  // After "#", so the browser never sends the token to a server or proxy that would write it to a log.
  const setupUrl = `${origin}/pair#token=${created.linkToken}`;

  return ok(
    {
      device: created.device,
      code: created.code,
      setupUrl,
      expiresAt: created.expiresAt,
    },
    201,
  );
}
