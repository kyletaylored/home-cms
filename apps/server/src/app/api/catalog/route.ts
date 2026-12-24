import { type NextRequest } from "next/server";
import { and, asc, eq, inArray, like } from "drizzle-orm";
import { CreateCatalogItemSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { ingredientCatalog, ingredientGroups, ingredientGroupMemberships } from "@/lib/db/schema";
import { attachGroupsToCatalogItems } from "@/lib/recipes/avoidances";
import { randomUUID } from "node:crypto";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const url = new URL(request.url);
  const search = url.searchParams.get("search");
  const category = url.searchParams.get("category");
  const groupId = url.searchParams.get("groupId");
  const defaultLimit = search && search.trim().length > 0 ? 20 : 500;
  const parsedLimit = parseInt(url.searchParams.get("limit") ?? String(defaultLimit), 10);
  const limit = Math.min(Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : defaultLimit, 500);

  const conditions = [];
  if (search && search.trim().length > 0) {
    conditions.push(like(ingredientCatalog.nameNormalized, `%${search.toLowerCase().trim()}%`));
  }
  if (category) conditions.push(eq(ingredientCatalog.category, category));
  if (groupId) {
    const matchingMemberships = await db
      .select({ catalogId: ingredientGroupMemberships.catalogId })
      .from(ingredientGroupMemberships)
      .where(eq(ingredientGroupMemberships.groupId, groupId));
    if (matchingMemberships.length === 0) return ok([]);
    conditions.push(
      inArray(
        ingredientCatalog.id,
        matchingMemberships.map((m) => m.catalogId),
      ),
    );
  }

  const results = await db
    .select()
    .from(ingredientCatalog)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(ingredientCatalog.category), asc(ingredientCatalog.nameNormalized))
    .limit(limit);

  const withGroups = await attachGroupsToCatalogItems(results);
  return ok(withGroups);
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const body = await request.json().catch(() => null);
  const parsed = CreateCatalogItemSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  const nameNormalized = parsed.data.name.toLowerCase().trim();
  if (!nameNormalized) {
    return err(ErrorCodes.VALIDATION_ERROR, "name must not be empty", 400);
  }

  const requestedGroupIds = [...new Set(parsed.data.groupIds ?? [])];
  if (requestedGroupIds.length > 0) {
    const validGroups = await db
      .select({ id: ingredientGroups.id })
      .from(ingredientGroups)
      .where(inArray(ingredientGroups.id, requestedGroupIds));
    if (validGroups.length !== requestedGroupIds.length) {
      return err(ErrorCodes.VALIDATION_ERROR, "One or more groupIds do not exist", 400);
    }
  }

  const existing = await db
    .select()
    .from(ingredientCatalog)
    .where(eq(ingredientCatalog.nameNormalized, nameNormalized))
    .limit(1);
  if (existing.length > 0) {
    // Idempotent: attach any newly requested groups to the existing item as well.
    if (requestedGroupIds.length > 0) {
      await db
        .insert(ingredientGroupMemberships)
        .values(requestedGroupIds.map((groupId) => ({ catalogId: existing[0].id, groupId })))
        .onConflictDoNothing();
    }
    const [enriched] = await attachGroupsToCatalogItems(existing);
    return ok(enriched, 200);
  }

  const item = {
    id: randomUUID(),
    name: parsed.data.name.trim(),
    nameNormalized,
    category: parsed.data.category,
    isBuiltin: 0,
  };
  await db.insert(ingredientCatalog).values(item);
  if (requestedGroupIds.length > 0) {
    await db
      .insert(ingredientGroupMemberships)
      .values(requestedGroupIds.map((groupId) => ({ catalogId: item.id, groupId })))
      .onConflictDoNothing();
  }

  const [enriched] = await attachGroupsToCatalogItems([item]);
  return ok(enriched, 201);
}
