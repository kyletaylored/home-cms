import { eq } from "drizzle-orm";
import { requireUserOrDevice } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { lists, listItems } from "@/lib/db/schema";
import { ListsView } from "./lists-view";
import { PageBody } from "@/components/page-body";
import { PageHeader } from "@/components/page-header";

export default async function ListsPage() {
  await requireUserOrDevice();

  const allLists = await db.select().from(lists).where(eq(lists.active, 1));
  const withItems = await Promise.all(
    allLists.map(async (list) => ({
      ...list,
      items: await db.select().from(listItems).where(eq(listItems.listId, list.id)),
    })),
  );

  return (
    <PageBody>
      <PageHeader
        title="Lists"
        description="Packing lists, wishlists, anything that isn't the weekly shopping list."
      />
      <ListsView lists={withItems} />
    </PageBody>
  );
}
