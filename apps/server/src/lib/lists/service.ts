import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { CreateListItemSchema, CreateListSchema, UpdateListItemSchema } from "@home-cms/shared";
import { ErrorCodes, notFoundError, ServiceError } from "@/lib/api/errors";
import { parseInput } from "@/lib/api/parse";
import { db } from "@/lib/db/client";
import { lists, listItems } from "@/lib/db/schema";

async function requireList(listId: string) {
  const list = await db.query.lists.findFirst({ where: eq(lists.id, listId) });
  if (!list) throw notFoundError("List not found");
  return list;
}

async function requireItem(listId: string, itemId: string) {
  const item = await db.query.listItems.findFirst({
    where: and(eq(listItems.id, itemId), eq(listItems.listId, listId)),
  });
  if (!item) throw notFoundError("Item not found");
  return item;
}

export async function createList(input: unknown, memberId: string | null) {
  const data = parseInput(CreateListSchema, input);
  const list = { id: randomUUID(), name: data.name, icon: data.icon ?? null, createdByMemberId: memberId };
  await db.insert(lists).values(list);
  return { ...list, items: [] };
}

export async function deleteList(listId: string) {
  const list = await requireList(listId);
  // list_items cascades at the DB level (fresh CREATE TABLE, verified
  // against a test DB) — no manual cleanup needed.
  await db.delete(lists).where(eq(lists.id, listId));
  return list;
}

export async function addListItem(listId: string, input: unknown, memberId: string | null) {
  await requireList(listId);
  const data = parseInput(CreateListItemSchema, input);
  const existingItems = await db.select().from(listItems).where(eq(listItems.listId, listId));
  const item = {
    id: randomUUID(),
    listId,
    label: data.label,
    sortOrder: existingItems.length,
    addedByMemberId: memberId,
  };
  await db.insert(listItems).values(item);
  return item;
}

export async function updateListItem(
  listId: string,
  itemId: string,
  input: unknown,
  options: { onlyCheck?: boolean } = {},
) {
  await requireItem(listId, itemId);
  const data = parseInput(UpdateListItemSchema, input);
  if (options.onlyCheck && Object.keys(data).some((field) => field !== "checked")) {
    throw new ServiceError(ErrorCodes.FORBIDDEN, "A kitchen screen or a child can only check items off", 403);
  }
  await db.update(listItems).set(data).where(eq(listItems.id, itemId));
  return requireItem(listId, itemId);
}

export async function deleteListItem(
  listId: string,
  itemId: string,
  options: { mayDelete?: (addedByMemberId: string | null) => Promise<boolean> } = {},
) {
  const item = await requireItem(listId, itemId);
  if (options.mayDelete && !(await options.mayDelete(item.addedByMemberId))) {
    throw new ServiceError(ErrorCodes.FORBIDDEN, "You can only remove items you added", 403);
  }
  await db.delete(listItems).where(eq(listItems.id, itemId));
  return item;
}
