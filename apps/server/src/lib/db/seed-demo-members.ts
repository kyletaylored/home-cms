import { randomUUID } from "node:crypto";
import { db } from "./client";
import { familyMembers, memberAvoidances } from "./schema";

// The generic Parent/Kid 1/Kid 2 roster (with avoidances) the demo household
// and several e2e specs build on. Deliberately NOT part of startup seeding:
// a real install's roster starts empty apart from the setup wizard's admin.
export async function seedDemoMembers() {
  const existingMembers = await db.select().from(familyMembers).limit(1);
  if (existingMembers.length === 0) {
    const parentId = randomUUID();
    const kid1Id = randomUUID();
    const kid2Id = randomUUID();

    await db.insert(familyMembers).values([
      { id: parentId, name: "Parent", isKid: 0, avatarColor: "#4c78a6" },
      { id: kid1Id, name: "Kid 1", isKid: 1, avatarColor: "#9b6a21" },
      { id: kid2Id, name: "Kid 2", isKid: 1, avatarColor: "#2a8277" },
    ]);

    await db.insert(memberAvoidances).values([
      {
        id: randomUUID(),
        memberId: kid1Id,
        avoidanceValue: "chicken drumstick",
        severity: "avoid",
      },
      {
        id: randomUUID(),
        memberId: kid1Id,
        avoidanceValue: "chicken wing",
        severity: "avoid",
      },
      {
        id: randomUUID(),
        memberId: kid1Id,
        avoidanceValue: "steak",
        severity: "avoid",
      },
      {
        id: randomUUID(),
        memberId: kid2Id,
        avoidanceValue: "shrimp",
        severity: "avoid",
      },
      {
        id: randomUUID(),
        memberId: kid2Id,
        avoidanceValue: "scallops",
        severity: "avoid",
      },
    ]);
    console.log("Seeded 3 family members with avoidances.");
  } else {
    console.log("Family members already seeded, skipping.");
  }
}
