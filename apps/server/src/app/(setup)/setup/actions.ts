"use server";

import { ApplyStarterPacksSchema, COMMON_ALLERGEN_SLUGS, DEFAULT_MEMBER_COLOR, MEMBER_COLORS } from "@home-cms/shared";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db/client";
import { eq, inArray } from "drizzle-orm";
import { users, familyMembers, ingredientGroups, memberAvoidances, settings, SETTING_KEYS } from "@/lib/db/schema";
import { seedIngredientGroups } from "@/lib/db/seed-groups";
import { provisionDefaultLayouts } from "@/lib/dashboard/provisionDefaultLayout";
import { isSetupComplete } from "@/lib/db/settings";
import { applyStarterPacks } from "@/lib/starter-packs/apply";
import { hashPassword } from "@/lib/auth/password";
import { startSession } from "@/lib/auth/start-session";
import { isValidTimeZone } from "@/lib/timezone";

const SetupSchema = z.object({
  householdName: z.string().trim().min(1),
  name: z.string().trim().min(1),
  username: z.string().trim().min(1),
  email: z.union([z.literal(""), z.string().email()]),
  password: z.string().min(8),
});
const FamilySchema = z
  .array(
    z.object({
      name: z.string().trim().min(1).max(100),
      isKid: z.boolean(),
      avoidGroupSlugs: z.array(z.enum(COMMON_ALLERGEN_SLUGS)).max(COMMON_ALLERGEN_SLUGS.length).optional(),
    }),
  )
  .max(20);

const ALREADY_SET_UP = { error: "This household is already set up. Sign in instead." };

function parseJson(value: FormDataEntryValue | null): unknown {
  try {
    return JSON.parse(String(value ?? "null"));
  } catch {
    return null;
  }
}

/** Returns the problem instead of throwing it: a production build hides the message of an error thrown here. */
export async function completeSetup(formData: FormData): Promise<{ error: string } | { success: true }> {
  // The real safety net against re-running the wizard against a live
  // household — independent of the (setup)/setup/layout.tsx redirect guard,
  // which only protects normal page navigation, not a form already loaded
  // in a stale tab/cached page. Without this, resubmitting would insert a
  // second admin user and silently overwrite the real household name.
  if (await isSetupComplete()) {
    return ALREADY_SET_UP;
  }

  const text = (field: string) => String(formData.get(field) ?? "").trim();
  const parsed = SetupSchema.safeParse({
    householdName: text("householdName"),
    name: text("name"),
    username: text("username"),
    email: text("email"),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) {
    return parsed.error.issues.some((issue) => issue.path[0] === "email")
      ? { error: "That email address doesn't look right. Check it, or leave it empty." }
      : { error: "Fill in every field, with a password of at least 8 characters." };
  }
  const { householdName, name, username, email, password } = parsed.data;
  const family = FamilySchema.safeParse(parseJson(formData.get("family")));
  const timeZone = text("timeZone");

  const userId = randomUUID();
  const memberId = randomUUID();
  const passwordHash = await hashPassword(password);

  const extraMembers = (family.success ? family.data : []).map((person, index) => ({
    id: randomUUID(),
    name: person.name,
    isKid: person.isKid ? 1 : 0,
    avatarColor: MEMBER_COLORS[(index + 1) % MEMBER_COLORS.length],
    avoidGroupSlugs: person.avoidGroupSlugs ?? [],
  }));
  const requestedSlugs = [...new Set(extraMembers.flatMap((m) => m.avoidGroupSlugs))];
  if (requestedSlugs.length > 0) {
    try {
      await seedIngredientGroups();
    } catch (error) {
      console.error("Couldn't seed ingredient groups during setup", error);
      return { error: "Couldn't load the food allergen list to save your family's avoidances. Try again." };
    }
  }

  // One transaction, so an interrupted setup leaves nothing behind and can be run again. It checks once more that
  // setup is still open: someone else can finish it while the password above is being hashed.
  let created: boolean;
  try {
    created = db.transaction((tx) => {
      const done = tx.select().from(settings).where(eq(settings.key, SETTING_KEYS.SETUP_COMPLETE)).get();
      if (done?.value === "1") return false;

      tx.insert(users).values({ id: userId, name, username, passwordHash, role: "admin", email: email || null }).run();
      // Every login also gets a household roster entry, so authorship (recipes, ratings, chores) always has
      // someone to attribute to. The admin has the first colour; everyone else gets the next one along.
      tx.insert(familyMembers)
        .values([
          { id: memberId, name, isKid: 0, avatarColor: DEFAULT_MEMBER_COLOR, userId },
          ...extraMembers.map(({ id, name, isKid, avatarColor }) => ({ id, name, isKid, avatarColor })),
        ])
        .run();

      if (requestedSlugs.length > 0) {
        const groupRows = tx
          .select()
          .from(ingredientGroups)
          .where(inArray(ingredientGroups.slug, requestedSlugs))
          .all();
        const groupBySlug = new Map(groupRows.map((g) => [g.slug, g]));
        const missingSlugs = requestedSlugs.filter((slug) => !groupBySlug.has(slug));
        if (missingSlugs.length > 0) {
          throw new Error(`Missing ingredient groups during setup: ${missingSlugs.join(", ")}`);
        }
        const avoidanceRows = extraMembers.flatMap((member) =>
          [...new Set(member.avoidGroupSlugs)].map((slug) => {
            const group = groupBySlug.get(slug)!;
            return {
              id: randomUUID(),
              memberId: member.id,
              catalogId: null,
              groupId: group.id,
              avoidanceValue: group.name,
              severity: "avoid" as const,
            };
          }),
        );
        if (avoidanceRows.length > 0) {
          tx.insert(memberAvoidances).values(avoidanceRows).run();
        }
      }

      const values = [
        { key: SETTING_KEYS.HOUSEHOLD_NAME as string, value: householdName },
        { key: SETTING_KEYS.SETUP_COMPLETE as string, value: "1" },
      ];
      if (isValidTimeZone(timeZone)) values.push({ key: SETTING_KEYS.HOUSEHOLD_TIMEZONE, value: timeZone });
      for (const row of values) {
        tx.insert(settings).values(row).onConflictDoUpdate({ target: settings.key, set: { value: row.value } }).run();
      }
      return true;
    });
  } catch (error) {
    console.error("Setup failed and was rolled back", error);
    return { error: "Couldn't save your household. Try again." };
  }
  if (!created) return ALREADY_SET_UP;

  // Never fatal from here: the account already works, and packs can be added later from each screen.
  try {
    const packs = ApplyStarterPacksSchema.safeParse(parseJson(formData.get("starterPacks")));
    if (packs.success) await applyStarterPacks(packs.data.packs, memberId);
  } catch (error) {
    console.error("Couldn't add the starter packs during setup", error);
  }
  try {
    await provisionDefaultLayouts(); // otherwise only at startup, so the first Home screen wouldn't be the admin's own
  } catch (error) {
    console.error("Couldn't create the Home layout during setup", error);
  }
  try {
    await startSession({ id: userId, sessionVersion: 0, passwordHash }, true);
  } catch (error) {
    console.error("Couldn't sign the new admin in after setup", error); // Home then sends them to sign in
  }
  return { success: true };
}
