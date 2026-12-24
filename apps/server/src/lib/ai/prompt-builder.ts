import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  familyMembers,
  ingredientCatalog,
  ingredientGroups,
  ingredientGroupMemberships,
  memberAvoidances,
} from "@/lib/db/schema";

const SYSTEM_INSTRUCTION =
  "You are a family recipe generator. Return ONLY a valid JSON object. No explanation, no markdown fences, no preamble, no trailing text. Your entire response must be parseable by JSON.parse() with no preprocessing.";

export async function formatAvoidancesForPrompt(): Promise<{ avoid: string; dislike: string }> {
  const [members, avoidances, groups, memberships] = await Promise.all([
    db.select().from(familyMembers),
    db
      .select({
        memberId: memberAvoidances.memberId,
        catalogId: memberAvoidances.catalogId,
        groupId: memberAvoidances.groupId,
        avoidanceValue: memberAvoidances.avoidanceValue,
        severity: memberAvoidances.severity,
        catalogName: ingredientCatalog.name,
        groupName: ingredientGroups.name,
      })
      .from(memberAvoidances)
      .leftJoin(ingredientCatalog, eq(memberAvoidances.catalogId, ingredientCatalog.id))
      .leftJoin(ingredientGroups, eq(memberAvoidances.groupId, ingredientGroups.id)),
    db.select({ id: ingredientGroups.id, name: ingredientGroups.name }).from(ingredientGroups),
    db
      .select({
        groupId: ingredientGroupMemberships.groupId,
        name: ingredientCatalog.name,
      })
      .from(ingredientGroupMemberships)
      .innerJoin(ingredientCatalog, eq(ingredientGroupMemberships.catalogId, ingredientCatalog.id)),
  ]);

  const groupNameById = new Map(groups.map((g) => [g.id, g.name]));
  const itemsByGroup = new Map<string, string[]>();
  for (const row of memberships) {
    const list = itemsByGroup.get(row.groupId) ?? [];
    list.push(row.name);
    itemsByGroup.set(row.groupId, list);
  }

  const avoidParts: string[] = [];
  const dislikeParts: string[] = [];

  for (const member of members) {
    const memberRows = avoidances.filter((a) => a.memberId === member.id);
    const avoids: string[] = [];
    const dislikes: string[] = [];

    for (const row of memberRows) {
      let label: string;
      if (row.groupId) {
        const groupName = row.groupName ?? groupNameById.get(row.groupId) ?? row.avoidanceValue;
        const membersList = itemsByGroup.get(row.groupId) ?? [];
        label =
          membersList.length > 0
            ? `${groupName} (such as ${membersList.slice(0, 12).join(", ")})`
            : groupName;
      } else if (row.catalogId) {
        label = row.catalogName ?? row.avoidanceValue;
      } else {
        label = row.avoidanceValue;
      }

      if (row.severity === "avoid") {
        avoids.push(`avoid ${label}`);
      } else {
        dislikes.push(label);
      }
    }

    if (avoids.length > 0) avoidParts.push(`${member.name}: ${avoids.join(", ")}`);
    if (dislikes.length > 0) dislikeParts.push(`${member.name}: ${dislikes.join(", ")}`);
  }

  return {
    avoid: avoidParts.join(" | "),
    dislike: dislikeParts.join(" | "),
  };
}

export async function buildRecipePrompt(params: {
  userPrompt: string;
  constraints: string[];
  cuisine: string;
  excludeRecipeNames: string[];
}): Promise<{ system: string; user: string }> {
  const { avoid, dislike } = await formatAvoidancesForPrompt();
  const constraintsCsv = params.constraints.join(", ");
  const excludeNamesCsv = params.excludeRecipeNames.join(", ");

  const dislikeLine = dislike
    ? `\nFamily dislikes — try to avoid when practical: ${dislike}`
    : "";

  const user = `Generate a recipe matching this request: ${params.userPrompt}

Constraints to apply: ${constraintsCsv}
Cuisine: ${params.cuisine} (use "any" if not specified — choose freely)
Family avoidances — do not include any of these ingredients: ${avoid}${dislikeLine}
Do not suggest any meal with these names: ${excludeNamesCsv}

Return this exact JSON shape and nothing else:
{
  "name": "string",
  "description": "string (1-2 friendly sentences)",
  "servings": number,
  "prep_minutes": number,
  "cook_minutes": number,
  "complexity": number (1=open a can or heat, 2=simple one-pan, 3=moderate skill, 4=multiple components, 5=advanced technique),
  "kid_friendly": boolean,
  "cuisine": "string (one of: american|chinese|japanese|korean|thai|indian|mexican|italian|mediterranean|french|greek|middle-eastern|latin-american|bbq|asian|other)",
  "food_groups": ["string"] (subset of: protein|vegetable|grain|dairy|fruit|fat),
  "tags": ["string"],
  "ingredients": [
    {
      "name": "string",
      "quantity": "string",
      "category": "staple|spice|pantry|fresh|protein|grain|dairy|other",
      "optional": boolean
    }
  ],
  "instructions": "string (markdown, numbered steps, written for a home cook)"
}`;

  return { system: SYSTEM_INSTRUCTION, user };
}
