import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { lists, listItems } from "@/lib/db/schema";
import { ListsView } from "./lists-view";
import { PageBody } from "@/components/page-body";

export default async function ListsPage() {
  await requireUser();

  const allLists = await db.select().from(lists).where(eq(lists.active, 1));
  const withItems = await Promise.all(
    allLists.map(async (list) => ({
      ...list,
      items: await db.select().from(listItems).where(eq(listItems.listId, list.id)),
    })),
  );

  return (
    <PageBody>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Lists</h1>
        <p className="text-sm text-muted-foreground">
          Packing lists, wishlists, anything that isn&apos;t the weekly shopping list.
        </p>
      </div>
      <ListsView lists={withItems} />
    </PageBody>
  );
}
