import { randomUUID } from "node:crypto";
import { STARTER_PACKS, type ApplyStarterPacks, type StarterPacksResult } from "@home-cms/shared";
import { db } from "@/lib/db/client";
import { chores, lists, listItems, rewards } from "@/lib/db/schema";

const key = (name: string) => name.trim().toLowerCase();

/**
 * Creates the chosen packs' chores, rewards and lists. Anything the household already has under the same name
 * is skipped, so adding a pack twice, or two packs that share an item, never makes a duplicate.
 */
export async function applyStarterPacks(
  selection: ApplyStarterPacks["packs"],
  createdByMemberId: string | null,
): Promise<StarterPacksResult> {
  const [haveChores, haveRewards, haveLists] = await Promise.all([
    db.select({ name: chores.name }).from(chores),
    db.select({ name: rewards.name }).from(rewards),
    db.select({ name: lists.name, active: lists.active }).from(lists),
  ]);
  const seen = {
    chores: new Set(haveChores.map((row) => key(row.name))),
    rewards: new Set(haveRewards.map((row) => key(row.name))),
    // An archived list isn't on screen, so it doesn't stop a new one.
    lists: new Set(haveLists.filter((row) => row.active).map((row) => key(row.name))),
  };
  const isNew = (kind: keyof typeof seen, name: string) => {
    if (seen[kind].has(key(name))) return false;
    seen[kind].add(key(name));
    return true;
  };

  const newChores: (typeof chores.$inferInsert)[] = [];
  const newRewards: (typeof rewards.$inferInsert)[] = [];
  const newLists: (typeof lists.$inferInsert)[] = [];
  const newListItems: (typeof listItems.$inferInsert)[] = [];

  for (const { id, items } of selection) {
    const pack = STARTER_PACKS.find((candidate) => candidate.id === id);
    if (!pack) continue;
    const wanted = (name: string) => !items || items.includes(name);

    if (pack.kind === "chores") {
      for (const item of pack.items) {
        if (wanted(item.name) && isNew("chores", item.name)) {
          newChores.push({ id: randomUUID(), ...item, createdByMemberId });
        }
      }
    } else if (pack.kind === "rewards") {
      for (const item of pack.items) {
        if (wanted(item.name) && isNew("rewards", item.name)) {
          newRewards.push({ id: randomUUID(), ...item, costType: "points", createdByMemberId });
        }
      }
    } else {
      const entries = pack.items.filter((item) => wanted(item.name));
      if (entries.length === 0 || !isNew("lists", pack.label)) continue;
      const listId = randomUUID();
      newLists.push({ id: listId, name: pack.label, icon: pack.icon, createdByMemberId });
      entries.forEach((item, sortOrder) =>
        newListItems.push({ id: randomUUID(), listId, label: item.name, sortOrder, addedByMemberId: createdByMemberId }),
      );
    }
  }

  // All or nothing: a list saved without its items would be skipped as "already there" on the next try.
  db.transaction((tx) => {
    if (newChores.length) tx.insert(chores).values(newChores).run();
    if (newRewards.length) tx.insert(rewards).values(newRewards).run();
    if (newLists.length) tx.insert(lists).values(newLists).run();
    if (newListItems.length) tx.insert(listItems).values(newListItems).run();
  });

  return { chores: newChores.length, rewards: newRewards.length, lists: newLists.length };
}
