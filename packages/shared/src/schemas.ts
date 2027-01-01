import { z } from "zod";
import { ThemeSettingsSchema } from "./theme";

import {
  CALENDAR_RANGE_MAX_DAYS,
  CUSTOM_CODE_MAX_LENGTH,
  INGREDIENT_CATEGORIES,
  MEAL_SLOTS,
  MEAL_ENTRY_KINDS,
  CHORE_RECURRENCES,
  CHORE_ROTATION_MODES,
  REWARD_CURRENCIES,
  BANK_TRANSACTION_TYPES,
  CALENDAR_SOURCE_TYPES,
  CALENDAR_SYNC_CONFLICT_SIDES,
  SCHEDULED_JOB_STATUSES,
  UPDATE_CHECK_OUTCOMES,
  BACKUP_FREQUENCIES,
  BACKUP_MIN_RETENTION,
  BACKUP_MAX_RETENTION,
  DEVICE_STATUSES,
  ASSISTANT_PERMISSIONS,
} from "./constants";

// Auth
export const LoginRequestSchema = z.object({
  username: z.string(),
  password: z.string(),
});
export const AuthTokensSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
});
export const ForgotPasswordRequestSchema = z.object({
  identifier: z.string().min(1), // username or email
});
export const ResetPasswordRequestSchema = z.object({
  token: z.string().min(1),
  newPassword: z.string().min(8),
});
export const UserSchema = z.object({
  id: z.string(),
  name: z.string(),
  username: z.string(),
  role: z.string(),
  email: z.string().email().nullable(),
  avatarUrl: z.string().nullable(),
});
export const UpdateProfileSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().nullable().optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).optional(),
});

// User management (admin only) — distinct from UpdateProfileSchema, which is
// the self-service "edit my own account" shape and never touches role.
export const ROLES = ["admin", "family_manager", "household_member", "child"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  family_manager: "Family manager",
  household_member: "Household member",
  child: "Child",
};
export const CreateUserSchema = z.object({
  name: z.string().min(1),
  username: z.string().min(1),
  password: z.string().min(8),
  role: z.enum(ROLES),
  email: z.string().email().nullable().optional(),
  familyMemberId: z.string().optional(), // link to an existing loginless member instead of creating a new one
});
export const AdminUpdateUserSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().nullable().optional(),
  role: z.enum(ROLES).optional(),
  password: z.string().min(8).optional(), // admin-initiated reset, sets directly (no current-password check)
});

// Avoidance flags (computed, not stored) — declared before RecipeSchema, which references it
export const AvoidanceFlagSchema = z.object({
  memberId: z.string(),
  memberName: z.string(),
  avoidanceValue: z.string(),
  severity: z.enum(["dislike", "avoid"]),
  catalogId: z.string().nullable().optional(),
  groupId: z.string().nullable().optional(),
  matchedIngredientName: z.string().nullable().optional(),
  unmatched: z.boolean().optional(),
});

// Recipes
export const RecipeSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  instructions: z.string().nullable(),
  servings: z.number(),
  prepMinutes: z.number().nullable(),
  cookMinutes: z.number().nullable(),
  complexity: z.number().min(1).max(5).nullable(),
  kidFriendly: z.number(),
  cuisine: z.string().nullable(),
  foodGroups: z.array(z.string()),
  tags: z.array(z.string()),
  source: z.string(),
  imageUrl: z.string().nullable(),
  createdByMemberId: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  // Computed fields included in GET responses:
  avgRating: z.number().nullable().optional(),
  avoidanceFlags: z.array(AvoidanceFlagSchema).optional(),
});
export const CreateRecipeSchema = RecipeSchema.omit({
  id: true,
  createdByMemberId: true, // derived server-side from the authenticated user
  createdAt: true,
  updatedAt: true,
  avgRating: true,
  avoidanceFlags: true,
}).extend({
  imageUrl: z.string().nullable().optional(),
});
export const UpdateRecipeSchema = CreateRecipeSchema.partial();

// Ingredients
export const IngredientSchema = z.object({
  id: z.string(),
  recipeId: z.string(),
  catalogId: z.string(),
  componentId: z.string().nullable(),
  quantity: z.string().nullable(),
  optional: z.number(),
  // Joined from catalog:
  name: z.string(),
  nameNormalized: z.string(),
  category: z.string(),
});

// Recipe components
export const RecipeComponentSchema = z.object({
  id: z.string(),
  recipeId: z.string(),
  role: z.string(),
  label: z.string(),
  swappable: z.number(),
  sortOrder: z.number(),
});

// Ingredient groups (allergens & dietary categories)
export const IngredientGroupSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  isAllergen: z.number(),
  isBuiltin: z.number(),
  sortOrder: z.number(),
  ingredientCount: z.number().optional(),
});

// Catalog
export const CatalogItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameNormalized: z.string(),
  category: z.string(),
  isBuiltin: z.number(),
  groups: z.array(IngredientGroupSchema).optional(),
  groupIds: z.array(z.string()).optional(),
});
export const CreateCatalogItemSchema = z.object({
  name: z.string().min(1),
  category: z.enum(INGREDIENT_CATEGORIES),
  groupIds: z.array(z.string().min(1)).optional(),
});

// Recipe URL import (extract-then-confirm draft — does not auto-save to DB)
export const ImportRecipeUrlRequestSchema = z.object({
  url: z.string().trim().min(1).max(2048),
});
export const ImportedRecipeIngredientSchema = z.object({
  raw: z.string(),
  name: z.string(),
  quantity: z.string().nullable(),
  catalogMatch: CatalogItemSchema.nullable(),
});
export const ImportedRecipeDraftSchema = z.object({
  name: z.string(),
  description: z.string().nullable(),
  instructions: z.string().nullable(),
  servings: z.number(),
  prepMinutes: z.number().nullable(),
  cookMinutes: z.number().nullable(),
  complexity: z.number().min(1).max(5).nullable(),
  kidFriendly: z.number(),
  cuisine: z.string().nullable(),
  foodGroups: z.array(z.string()),
  tags: z.array(z.string()),
  source: z.string(),
  sourceUrl: z.string(),
  imageUrl: z.string().nullable(),
  ingredients: z.array(ImportedRecipeIngredientSchema),
});
export const ImportRecipeUrlResponseSchema = z.object({
  recipe: ImportedRecipeDraftSchema,
  extractionMethod: z.enum(["json-ld"]),
});
export const ImportRecipeUrlAiResponseSchema = z.object({
  recipe: ImportedRecipeDraftSchema,
  extractionMethod: z.enum(["json-ld", "ai"]),
});

// Meal ratings
export const MealRatingSchema = z.object({
  id: z.string(),
  recipeId: z.string(),
  rating: z.number().min(1).max(5),
  ratedBy: z.string(),
  ratedByMemberId: z.string().nullable(),
  notes: z.string().nullable(),
  cookedOn: z.string().nullable(),
  createdAt: z.string(),
});
export const CreateMealRatingSchema = z.object({
  rating: z.number().min(1).max(5),
  ratedBy: z.string(),
  ratedByMemberId: z.string().nullable().optional(),
  notes: z.string().optional(),
  /** Left out, the server uses today's date in the household time zone. */
  cookedOn: z.string().optional(),
});

// Household
export const HouseholdSchema = z.object({
  /** IANA name, like America/Chicago. */
  timeZone: z.string(),
  /** ISO 4217 code, like USD. */
  currency: z.string(),
  theme: ThemeSettingsSchema,
});

// Meal plans
export const MealPlanSchema = z.object({
  id: z.string(),
  weekStart: z.string(),
  /** The login (`users.id`) that made it. */
  createdBy: z.string().nullable(),
  notes: z.string().nullable(),
  createdAt: z.string(),
});
export const MealPlanEntrySchema = z.object({
  id: z.string(),
  planId: z.string(),
  recipeId: z.string().nullable(),
  dayOfWeek: z.number().min(0).max(6),
  mealSlot: z.enum(MEAL_SLOTS),
  entryKind: z.enum(MEAL_ENTRY_KINDS),
  leftoverSourceEntryId: z.string().nullable(),
  freeformLabel: z.string().nullable(),
  complexityOverride: z.number().nullable(),
  gcalEventId: z.string().nullable(),
  // Joined:
  recipe: RecipeSchema.optional(),
  // Joined display info for a leftovers entry — the recipe name of the
  // entry `leftoverSourceEntryId` points to, if it and its recipe still exist.
  leftoverSourceRecipeName: z.string().nullable().optional(),
});
const EntryPlacementSchema = z.object({
  dayOfWeek: z.number().min(0).max(6),
  mealSlot: z.enum(MEAL_SLOTS),
});
export const CreateEntrySchema = z.discriminatedUnion("entryKind", [
  EntryPlacementSchema.extend({ entryKind: z.literal("recipe"), recipeId: z.string() }),
  EntryPlacementSchema.extend({
    entryKind: z.literal("leftovers"),
    leftoverSourceEntryId: z.string(),
  }),
  EntryPlacementSchema.extend({
    entryKind: z.literal("freeform"),
    freeformLabel: z.string().min(1),
  }),
]);
export const UpdateEntrySchema = z.object({
  dayOfWeek: z.number().min(0).max(6).optional(),
  mealSlot: z.enum(MEAL_SLOTS).optional(),
});

// Shopping list
function isRealMonday(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().startsWith(value) &&
    date.getUTCDay() === 1
  );
}

export const ShoppingItemSchema = z.object({
  name: z.string(),
  quantity: z.string(),
  category: z.string(),
  ambiguous: z.boolean(), // true if quantities couldn't be summed
  sourceRecipes: z.array(z.string()),
  // Optional for backwards compatibility with older servers/clients:
  catalogId: z.string().optional(),
  checked: z.boolean().optional(),
  checkedAt: z.string().nullable().optional(),
  checkedByMemberId: z.string().nullable().optional(),
});
export const ShoppingListSchema = z.object({
  weekStart: z.string(),
  needToBuy: z.array(ShoppingItemSchema),
  checkPantry: z.array(ShoppingItemSchema),
});
export const SetShoppingCheckSchema = z.object({
  weekStart: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "weekStart must be YYYY-MM-DD")
    .refine(isRealMonday, { message: "weekStart must be a Monday" }),
  catalogId: z.string().min(1),
  checked: z.boolean(),
});
export const ShoppingCheckStateSchema = z.object({
  weekStart: z.string(),
  catalogId: z.string(),
  checked: z.boolean(),
  checkedAt: z.string().nullable(),
  checkedByMemberId: z.string().nullable(),
});

// Family members
export const AvoidanceSchema = z.object({
  id: z.string(),
  memberId: z.string(),
  avoidanceValue: z.string(),
  reason: z.string().nullable(),
  severity: z.enum(["dislike", "avoid"]),
  catalogId: z.string().nullable().optional(),
  groupId: z.string().nullable().optional(),
  groupSlug: z.string().nullable().optional(),
  needsReview: z.boolean().optional(),
});
export const CreateAvoidanceSchema = z
  .object({
    catalogId: z.string().min(1).optional(),
    groupId: z.string().min(1).optional(),
    avoidanceValue: z.string().min(1).optional(),
    severity: z.enum(["dislike", "avoid"]),
    reason: z.string().optional(),
  })
  .refine(
    (data) => Boolean(data.catalogId) || Boolean(data.groupId) || Boolean(data.avoidanceValue?.trim()),
    { message: "Provide a catalogId, groupId, or avoidanceValue" },
  )
  .refine((data) => !(data.catalogId && data.groupId), {
    message: "Provide either catalogId or groupId, not both",
  });
export const BulkCreateAvoidancesSchema = z.object({
  items: z
    .array(
      z
        .object({
          catalogId: z.string().min(1).optional(),
          groupId: z.string().min(1).optional(),
          severity: z.enum(["dislike", "avoid"]).default("avoid"),
          reason: z.string().optional(),
        })
        .refine((data) => Boolean(data.catalogId) !== Boolean(data.groupId), {
          message: "Each item must specify exactly one of catalogId or groupId",
        }),
    )
    .min(1)
    .max(100),
});
export const UpdateAvoidanceSchema = z
  .object({
    catalogId: z.string().min(1).nullable().optional(),
    groupId: z.string().min(1).nullable().optional(),
    severity: z.enum(["dislike", "avoid"]).optional(),
    reason: z.string().nullable().optional(),
  })
  .refine((data) => !(data.catalogId && data.groupId), {
    message: "Provide either catalogId or groupId, not both",
  });
export const FamilyMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  isKid: z.number(),
  avatarColor: z.string(),
  icon: z.string().nullable(),
  avatarUrl: z.string().nullable().optional(),
  userId: z.string().nullable(),
  rewardPreference: z.enum(REWARD_CURRENCIES).nullable(),
  /** MM-DD, without the year. */
  birthday: z.string().nullable(),
  createdAt: z.string(),
  avoidances: z.array(AvoidanceSchema).optional(),
});
export const CreateFamilyMemberSchema = z.object({
  name: z.string().min(1),
  isKid: z.number(),
  avatarColor: z.string().optional(),
  icon: z.string().optional(),
  rewardPreference: z.enum(REWARD_CURRENCIES).optional(),
  birthday: z
    .string()
    .regex(/^\d{2}-\d{2}$/, "Birthday must be MM-DD")
    .nullable()
    .optional(),
});
export const UpdateFamilyMemberSchema = CreateFamilyMemberSchema.partial();

// Kids picks
export const KidsPickSchema = z.object({
  id: z.string(),
  recipeId: z.string(),
  memberId: z.string(),
  weekStart: z.string(),
  createdAt: z.string(),
});
export const CreateKidsPickSchema = z.object({
  recipeId: z.string(),
  memberId: z.string(),
  weekStart: z.string(),
});
export const KidsPickWithRecipeSchema = z.object({
  id: z.string(),
  recipeId: z.string(),
  memberId: z.string(),
  memberName: z.string(),
  recipe: RecipeSchema.nullable(),
});

function isRealIsoDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// Chores — name/reward config only; who does it and on what schedule lives
// on ChoreAssignmentSchema, since one chore can be assigned to multiple
// people who each need their own schedule and completion history.
export const ChoreSchema = z.object({
  id: z.string(),
  name: z.string(),
  icon: z.string().nullable(),
  pointsValue: z.number().nullable(),
  currencyValueCents: z.number().nullable(),
  rotationMode: z.enum(CHORE_ROTATION_MODES).optional(),
  rotationIndex: z.number().int().optional(),
  rotationAnchorDate: z.string().nullable().optional(),
  active: z.number(),
  createdByMemberId: z.string().nullable(),
  createdAt: z.string(),
  // Joined, included in GET responses:
  assignments: z.array(z.lazy(() => ChoreAssignmentSchema)).optional(),
});
export const CreateChoreSchema = z
  .object({
    name: z.string().min(1),
    icon: z.string().optional(),
    pointsValue: z.number().int().min(0).optional(),
    currencyValueCents: z.number().int().min(0).optional(),
    rotationMode: z.enum(CHORE_ROTATION_MODES).optional(),
    rotationAnchorDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "rotationAnchorDate must be YYYY-MM-DD")
      .refine(isRealIsoDate, { message: "rotationAnchorDate must be a real date" })
      .nullable()
      .optional(),
  })
  .refine((data) => data.pointsValue != null || data.currencyValueCents != null, {
    message: "A chore must offer at least one of pointsValue or currencyValueCents",
  });
export const UpdateChoreSchema = z.object({
  name: z.string().min(1).optional(),
  icon: z.string().optional(),
  pointsValue: z.number().int().min(0).nullable().optional(),
  currencyValueCents: z.number().int().min(0).nullable().optional(),
  rotationMode: z.enum(CHORE_ROTATION_MODES).optional(),
  rotationIndex: z.number().int().optional(),
  rotationAnchorDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "rotationAnchorDate must be YYYY-MM-DD")
    .refine(isRealIsoDate, { message: "rotationAnchorDate must be a real date" })
    .nullable()
    .optional(),
  active: z.number().optional(),
});

// Chore assignments — the "who + when" for a chore.
export const ChoreAssignmentSchema = z.object({
  id: z.string(),
  choreId: z.string(),
  memberId: z.string(),
  recurrence: z.enum(CHORE_RECURRENCES),
  recurrenceDays: z.array(z.number().min(0).max(6)).nullable(), // 0=Mon..6=Sun, only meaningful when recurrence='weekly'
  turnOrder: z.number().int().optional(),
  active: z.number(),
  createdAt: z.string(),
});
export const CreateChoreAssignmentSchema = z.object({
  memberId: z.string(),
  recurrence: z.enum(CHORE_RECURRENCES).default("once"),
  recurrenceDays: z.array(z.number().min(0).max(6)).optional(),
  turnOrder: z.number().int().min(0).optional(),
});
export const UpdateChoreAssignmentSchema = z.object({
  recurrence: z.enum(CHORE_RECURRENCES).optional(),
  recurrenceDays: z.array(z.number().min(0).max(6)).nullable().optional(),
  turnOrder: z.number().int().min(0).optional(),
  active: z.number().optional(),
});

// The computed "chore board" — due-today resolution + completion status,
// shared by the web Server Component page and GET /api/chores/board (which
// mobile calls, since it has no server-side rendering of its own) so both
// clients agree on what "due today" and "done" mean.
export const ChoreBoardItemSchema = z.object({
  chore: ChoreSchema,
  assignmentId: z.string().nullable(),
  memberId: z.string().nullable(), // null = open "Anyone" pool
  recurrence: z.string(),
  due: z.boolean(),
  done: z.boolean(),
  // Optional/nullable for backwards compatibility with older clients: the
  // completion that marked this item done (and who did it), so the board can
  // offer an Undo action.
  completionId: z.string().nullable().optional(),
  completedByMemberId: z.string().nullable().optional(),
  // Optional rotation metadata (additive for backwards compatibility):
  rotationMode: z.enum(CHORE_ROTATION_MODES).optional(),
  currentTurnMemberId: z.string().nullable().optional(),
  rotationMembers: z.array(z.string()).optional(),
});

export const SkipTurnResponseSchema = z.object({
  choreId: z.string(),
  rotationIndex: z.number().int(),
  currentTurnMemberId: z.string().nullable(),
});

// Chore completions — append-only event log, mirrors meal_ratings/kids_picks
// rather than a pre-generated set of occurrences.
export const ChoreCompletionSchema = z.object({
  id: z.string(),
  choreId: z.string(),
  completedByMemberId: z.string().nullable(),
  completedOn: z.string(),
  rewardType: z.enum(REWARD_CURRENCIES),
  rewardAmount: z.number(),
  createdAt: z.string(),
});
export const CreateChoreCompletionSchema = z.object({
  memberId: z.string(),
  // ISO calendar date (YYYY-MM-DD) that exists; defaults to today server-side.
  completedOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "completedOn must be YYYY-MM-DD")
    .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v), {
      message: "completedOn must be a real date",
    })
    .optional(),
});

// Rewards — the redeemable catalog.
export const RewardSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  costType: z.enum(REWARD_CURRENCIES),
  cost: z.number(),
  icon: z.string().nullable(),
  active: z.number(),
  createdByMemberId: z.string().nullable(),
  createdAt: z.string(),
});
export const CreateRewardSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  costType: z.enum(REWARD_CURRENCIES),
  cost: z.number().int().min(1),
  icon: z.string().optional(),
});
export const UpdateRewardSchema = CreateRewardSchema.partial().extend({
  active: z.number().optional(),
});

// Bank — redemptions, payouts, and manual corrections. Balances themselves
// are never stored; see MemberBalanceSchema for the computed-aggregate shape.
export const BankTransactionSchema = z.object({
  id: z.string(),
  memberId: z.string().nullable(),
  currency: z.enum(REWARD_CURRENCIES),
  amount: z.number(), // negative for redemption/payout, positive for a correction
  transactionType: z.enum(BANK_TRANSACTION_TYPES),
  rewardId: z.string().nullable(),
  note: z.string().nullable(),
  recordedByMemberId: z.string().nullable(),
  createdAt: z.string(),
});
// Redeeming a specific reward — always PIN-gated, since it's the "cash out"
// action a kid could otherwise trigger unsupervised on the shared display.
export const RedeemRewardRequestSchema = z.object({
  memberId: z.string(),
  pin: z.string().min(1),
});
// A manual payout (e.g. a parent hands over cash offline) or correction —
// also PIN-gated for the same reason.
export const CreatePayoutRequestSchema = z.object({
  memberId: z.string(),
  currency: z.enum(REWARD_CURRENCIES),
  amount: z.number().int(), // signed; negative to deduct (payout), positive for a correction
  note: z.string().optional(),
  pin: z.string().min(1),
});
export const MemberBalanceSchema = z.object({
  memberId: z.string(),
  points: z.number(),
  currencyCents: z.number(),
});

// General-purpose lists — deliberately separate from the computed weekly
// shopping list (see the schema.ts comment on the `lists` table for why).
export const ListSchema = z.object({
  id: z.string(),
  name: z.string(),
  icon: z.string().nullable(),
  active: z.number(),
  createdByMemberId: z.string().nullable(),
  createdAt: z.string(),
  items: z.array(z.lazy(() => ListItemSchema)).optional(),
});
export const CreateListSchema = z.object({
  name: z.string().min(1),
  icon: z.string().optional(),
});
export const UpdateListSchema = z.object({
  name: z.string().min(1).optional(),
  icon: z.string().optional(),
  active: z.number().optional(),
});

export const ListItemSchema = z.object({
  id: z.string(),
  listId: z.string(),
  label: z.string(),
  checked: z.number(),
  sortOrder: z.number(),
  addedByMemberId: z.string().nullable(),
  createdAt: z.string(),
});
export const CreateListItemSchema = z.object({
  label: z.string().min(1),
});
export const UpdateListItemSchema = z.object({
  label: z.string().min(1).optional(),
  checked: z.number().optional(),
  sortOrder: z.number().optional(),
});

// Polls
export const POLL_MAX_OPTIONS = 8;
export const PollSchema = z.object({
  id: z.string(),
  question: z.string(),
  /** ISO time, UTC. Null when it stays open until someone ends it. */
  closesAt: z.string().nullable(),
  open: z.boolean(),
  createdByMemberId: z.string().nullable(),
  createdAt: z.string(),
  options: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      /** Null while the poll is open, so nobody votes for what is ahead. */
      votes: z.number().nullable(),
      /** Has the most votes. More than one can on a tie. Always false while the poll is open. */
      won: z.boolean(),
      /** The recipe it stands for. Null for plain text, or when the recipe was deleted. */
      recipeId: z.string().nullable(),
      /** What people who can vote avoid or dislike in that recipe. Only for an open poll and for winners. */
      avoidanceFlags: z.array(AvoidanceFlagSchema),
    }),
  ),
  voters: z.array(z.object({ memberId: z.string(), voted: z.boolean() })),
  /** What the signed-in person voted for. Null on a shared screen. */
  myOptionId: z.string().nullable(),
});
const CreatePollOptionSchema = z.union([
  z.string().trim().min(1, "Fill in every choice").max(100, "Use 100 characters or fewer for a choice"),
  /** Takes the recipe's name. */
  z.object({ recipeId: z.string().min(1) }),
]);
export const CreatePollSchema = z.object({
  question: z.string().trim().min(1, "Write a question").max(200, "Use 200 characters or fewer"),
  options: z
    .array(CreatePollOptionSchema)
    .min(2, "Add at least two choices")
    .max(POLL_MAX_OPTIONS, `Add at most ${POLL_MAX_OPTIONS} choices`)
    .refine((options) => new Set(options.map((o) => (typeof o === "string" ? o.toLowerCase() : `recipe ${o.recipeId}`))).size === options.length, "Two choices are the same"),
  memberIds: z.array(z.string().min(1)).min(1, "Choose who can vote").max(100),
  /** ISO time with a zone, like 2026-07-15T18:00:00Z. */
  closesAt: z.iso.datetime({ offset: true }).optional(),
});
export const VotePollSchema = z.object({
  memberId: z.string().min(1),
  optionId: z.string().min(1),
});

// Photos for the kitchen screen. The picture itself is at /api/photos/{id}/image.
/** Every backup holds every photo, so there is an end to how many. */
export const PHOTO_LIMIT = 500;
export const PhotoSchema = z.object({
  id: z.string(),
  /** ISO time, UTC. Null when it isn't known. */
  takenAt: z.string().nullable(),
  /** Kept, but not shown on the kitchen screen. */
  hidden: z.boolean(),
  addedByMemberId: z.string().nullable(),
  createdAt: z.string(),
});
export const UpdatePhotoSchema = z.object({ hidden: z.boolean() });

/** What a kitchen screen shows when nobody touches it. */
export const IdleScreenSchema = z.object({
  photoIds: z.array(z.string()),
  /** Within seven days, today included. */
  nextEvent: z
    .object({
      title: z.string(),
      /** Household time without a zone, like 2026-07-15T16:00:00, or only the date for an all-day event. */
      startAt: z.string(),
      allDay: z.boolean(),
    })
    .nullable(),
});

// Digitize-anything assistant — extract an event from a photo (e.g. a
// school flyer) and/or pasted text, using the existing Gemini integration.
// At least one of text/imageBase64 is required (enforced by .refine below).
// The response is NOT auto-saved — it's shaped exactly like
// CreateCalendarEventSchema so the client can show an editable confirm
// step and POST it to /api/calendar-events unchanged, same
// extract-then-confirm pattern already used for AI recipe generation.
export const DigitizeEventRequestSchema = z
  .object({
    text: z.string().optional(),
    imageBase64: z.string().optional(),
    imageMimeType: z.string().optional(),
  })
  .refine((data) => Boolean(data.text?.trim()) || Boolean(data.imageBase64), {
    message: "Provide text, an image, or both",
  });
export const DigitizedEventSchema = z.object({
  title: z.string(),
  description: z.string().nullable(),
  location: z.string().nullable(),
  startAt: z.string(),
  endAt: z.string(),
  allDay: z.boolean(),
});

// Calendar events — the Google-sync-aware surface (meals, tasks, and
// standalone events). Chores are never represented here; the unified
// calendar view merges this with a computed chore-occurrence overlay
// client-side/server-side, not via this schema.
export const CalendarEventSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  location: z.string().nullable(),
  startAt: z.string(),
  endAt: z.string(),
  allDay: z.number(),
  sourceType: z.enum(CALENDAR_SOURCE_TYPES).nullable(),
  sourceId: z.string().nullable(),
  createdByMemberId: z.string().nullable(),
  assignedMemberId: z.string().nullable(),
  googleEventId: z.string().nullable(),
  /** When Google last changed it, as Google wrote it. */
  googleUpdatedAt: z.string().nullable(),
  deletedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
const EventTimeSchema = z
  .string()
  .refine((value) => /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}|$)/.test(value) && !Number.isNaN(Date.parse(value)), {
    message: "Use a date and time like 2026-07-15T16:00, or a date like 2026-07-15",
  });
export const CreateCalendarEventSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  location: z.string().optional(),
  startAt: EventTimeSchema,
  endAt: EventTimeSchema,
  allDay: z.number().optional(),
  assignedMemberId: z.string().nullable().optional(),
});
export const UpdateCalendarEventSchema = CreateCalendarEventSchema.partial();

// Tasks — one-off, non-reward-bearing to-dos, distinct from chores.
export const TaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  dueAt: z.string().nullable(),
  assignedMemberId: z.string().nullable(),
  completedAt: z.string().nullable(),
  createdByMemberId: z.string().nullable(),
  createdAt: z.string(),
});
export const CreateTaskSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  dueAt: z.string().optional(),
  assignedMemberId: z.string().optional(),
});
export const UpdateTaskSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  dueAt: z.string().nullable().optional(),
  assignedMemberId: z.string().nullable().optional(),
  completedAt: z.string().nullable().optional(), // set to mark complete/reopen
});

// Calendar sync conflicts — read-only audit log, no create/update schema.
export const CalendarSyncConflictSchema = z.object({
  id: z.string(),
  calendarEventId: z.string(),
  resolvedAt: z.string(),
  keptSide: z.enum(CALENDAR_SYNC_CONFLICT_SIDES),
  discardedSnapshot: z.object({
    title: z.string(),
    startAt: z.string(),
    endAt: z.string(),
  }),
});

export const CalendarSyncConflictDetailSchema = CalendarSyncConflictSchema.extend({
  eventTitle: z.string(),
});

export const CalendarSyncErrorInfoSchema = z.object({
  code: z.enum(["auth_expired", "not_linked", "not_configured", "rate_limited", "api_error", "unknown"]),
  message: z.string(),
  needsReconnect: z.boolean(),
});

export const CalendarSyncStatusSchema = z.object({
  enabled: z.boolean(),
  connected: z.boolean(),
  status: z.enum(["ok", "error", "conflict", "disabled", "disconnected", "idle"]),
  lastSyncedAt: z.string().nullable(),
  lastAttemptAt: z.string().nullable(),
  lastFullSyncAt: z.string().nullable(),
  lastSummary: z.string().nullable(),
  error: CalendarSyncErrorInfoSchema.nullable(),
  // The last error is cleared while a sync runs, so ask again before trusting `status`.
  running: z.boolean(),
  conflictCount: z.number().int().nonnegative(),
  conflicts: z.array(CalendarSyncConflictDetailSchema),
});

// One row per family member — which calendar view they land on and which
// item kinds show by default (booleans, not 0/1, at the API boundary; the
// DB stores 0/1 integers per SQLite convention, mapped in the db helper).
export const CalendarViewPreferenceSchema = z.object({
  id: z.string(),
  memberId: z.string(),
  defaultView: z.enum(["day", "week", "month", "agenda"]),
  filterEvents: z.boolean(),
  filterMeals: z.boolean(),
  filterTasks: z.boolean(),
  filterChores: z.boolean(),
  updatedAt: z.string().nullable(),
});
export const UpdateCalendarViewPreferenceSchema = z.object({
  defaultView: z.enum(["day", "week", "month", "agenda"]).optional(),
  filterEvents: z.boolean().optional(),
  filterMeals: z.boolean().optional(),
  filterTasks: z.boolean().optional(),
  filterChores: z.boolean().optional(),
});

interface NotificationKind {
  label: string;
  description: string;
  /** The lowest role that gets it. */
  role: Role;
  onByDefault: boolean;
}

/** Every kind of notification. People choose per kind; a new kind needs an entry here and nothing in the apps. */
export const NOTIFICATION_KINDS = {
  chore_completed: {
    label: "Finished chores",
    description: "When someone else finishes a chore",
    role: "family_manager",
    onByDefault: true,
  },
  reward_redeemed: {
    label: "Your rewards",
    description: "When you redeem a reward",
    role: "child",
    onByDefault: true,
  },
  task_due: {
    label: "Due tasks",
    description: "When one of your tasks is due within a day, until it's done",
    role: "child",
    onByDefault: true,
  },
  dinner_tonight: {
    label: "Tonight's dinner",
    description: "What's planned for dinner, from noon",
    role: "child",
    onByDefault: false,
  },
  backup_failed: {
    label: "Failed backups",
    description: "When a backup can't be made",
    role: "admin",
    onByDefault: true,
  },
  calendar_sync_failed: {
    label: "Calendar sync problems",
    description: "When Google Calendar sync stops working",
    role: "admin",
    onByDefault: true,
  },
  app_update: {
    label: "Home CMS updates",
    description: "When a new version is available or was installed",
    role: "admin",
    onByDefault: true,
  },
} as const satisfies Record<string, NotificationKind>;
export type NotificationType = keyof typeof NOTIFICATION_KINDS;
export const NOTIFICATION_TYPES = Object.keys(NOTIFICATION_KINDS) as [NotificationType, ...NotificationType[]];

/** `type` is any text here, so that an older app still shows a kind that was added later. */
export const NotificationChoiceSchema = z.object({
  type: z.string(),
  label: z.string(),
  description: z.string(),
  enabled: z.boolean(),
});
export type NotificationChoice = z.infer<typeof NotificationChoiceSchema>;

export const UpdateNotificationChoiceSchema = z.object({
  type: z.enum(NOTIFICATION_TYPES),
  enabled: z.boolean(),
});

export const NotificationSchema = z.object({
  id: z.string(),
  memberId: z.string(),
  type: z.string(),
  title: z.string(),
  body: z.string().nullable(),
  linkHref: z.string().nullable(),
  /** What it is about, such as a chore completion and its id. */
  sourceType: z.string().nullable(),
  sourceId: z.string().nullable(),
  readAt: z.string().nullable(),
  createdAt: z.string().nullable(),
});

export const NavOrientationSchema = z.object({
  navOrientation: z.enum(["auto", "vertical", "horizontal"]),
});

export const DashboardWidgetLayoutEntrySchema = z.object({
  id: z.string(),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  w: z.number().int().min(1),
  h: z.number().int().min(1),
});
export const ReorderDashboardWidgetsRequestSchema = z.object({
  layout: z.array(DashboardWidgetLayoutEntrySchema).min(1),
});
/** How many columns the dashboard's grid has on a tablet or computer. */
export const DASHBOARD_COLUMNS = 4;
/** The most rows one widget can take. */
export const DASHBOARD_MAX_HEIGHT = 100;

/** A whole dashboard, in the order a phone stacks the widgets. Each widget type is on it at most once. */
export const SaveDashboardLayoutRequestSchema = z.object({
  widgets: z
    .array(
      z
        .object({
          widgetDefinitionId: z.string().min(1).max(100),
          x: z.number().int().min(0).max(DASHBOARD_COLUMNS - 1),
          y: z.number().int().min(0).max(1000),
          w: z.number().int().min(1).max(DASHBOARD_COLUMNS),
          h: z.number().int().min(1).max(DASHBOARD_MAX_HEIGHT),
        })
        .refine(({ x, w }) => x + w <= DASHBOARD_COLUMNS, "The widget doesn't fit on the grid"),
    )
    .min(1)
    .max(50)
    .refine((widgets) => new Set(widgets.map((w) => w.widgetDefinitionId)).size === widgets.length, "Each widget can be there once"),
});
export type SaveDashboardLayoutRequest = z.infer<typeof SaveDashboardLayoutRequestSchema>;

export const AddDashboardWidgetRequestSchema = z.object({
  widgetDefinitionId: z.string().min(1),
});
export const UpdateDashboardWidgetConfigRequestSchema = z.object({
  // Raw JSON string, stored as-is in dashboard_layout_widgets.configJson —
  // each widget type owns its own config shape (e.g. list_preview's
  // { listId }), so this stays a passthrough rather than a per-type union.
  configJson: z.string().nullable(),
});

/** A first and last day, both included. */
export const CalendarRangeSchema = z.object({ start: z.iso.date(), end: z.iso.date() }).superRefine(({ start, end }, ctx) => {
  const days = (Date.parse(end) - Date.parse(start)) / 86_400_000 + 1;
  if (days < 1) ctx.addIssue({ code: "custom", path: ["end"], message: "end must not be before start" });
  if (days > CALENDAR_RANGE_MAX_DAYS) {
    ctx.addIssue({ code: "custom", path: ["end"], message: `Ask for ${CALENDAR_RANGE_MAX_DAYS} days or fewer` });
  }
});

// The merged calendar surface — GET /api/calendar/unified. Chores are
// included as a computed overlay (kind: 'chore') even though they never
// live in calendar_events or sync to Google; see that table's schema
// comment for why.
export const UnifiedCalendarItemSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("event"),
    id: z.string(),
    title: z.string(),
    date: z.string(),
    allDay: z.boolean(),
    memberId: z.string().nullable(),
  }),
  z.object({
    kind: z.literal("meal"),
    id: z.string(),
    title: z.string(),
    date: z.string(),
    mealSlot: z.string(),
    recipeId: z.string().nullable(),
    entryKind: z.enum(MEAL_ENTRY_KINDS),
  }),
  z.object({
    kind: z.literal("task"),
    id: z.string(),
    title: z.string(),
    date: z.string(),
    completed: z.boolean(),
    memberId: z.string().nullable(),
  }),
  z.object({
    kind: z.literal("chore"),
    id: z.string(),
    title: z.string(),
    date: z.string(),
    memberId: z.string().nullable(),
    done: z.boolean(),
  }),
]);

// AI generation
export const GenerateRecipeRequestSchema = z.object({
  prompt: z.string().min(1),
  constraints: z.array(z.string()).default([]),
  cuisine: z.string().default("any"),
  excludeRecipeNames: z.array(z.string()).default([]),
});
export const GeneratedRecipeSchema = z.object({
  name: z.string(),
  description: z.string(),
  servings: z.number(),
  prep_minutes: z.number(),
  cook_minutes: z.number(),
  complexity: z.number().min(1).max(5),
  kid_friendly: z.boolean(),
  cuisine: z.string(),
  food_groups: z.array(z.string()),
  tags: z.array(z.string()),
  ingredients: z.array(
    z.object({
      name: z.string(),
      quantity: z.string(),
      category: z.enum(INGREDIENT_CATEGORIES),
      optional: z.boolean(),
    }),
  ),
  instructions: z.string(),
});

// Settings
export const UpdateSettingsSchema = z.record(z.string(), z.string());
/** HTML an admin adds to every page of the web app. Stored as it is typed: it's meant to hold scripts. */
export const CustomCodeSchema = z
  .string()
  .max(CUSTOM_CODE_MAX_LENGTH, `Custom code can be at most ${CUSTOM_CODE_MAX_LENGTH} characters`);
export const GeminiKeyRequestSchema = z.object({
  apiKey: z.string().min(1),
});
export const OpenAIKeyRequestSchema = z.object({
  apiKey: z.string().min(1),
});
export const AnthropicKeyRequestSchema = z.object({
  apiKey: z.string().min(1),
});
export const ActiveAiProviderRequestSchema = z.object({
  provider: z.enum(["gemini", "openai", "anthropic"]),
});
/** `calendarId` is one of the signed-in admin's own Google calendars, and is needed to turn sync on. */
export const CalendarSyncSettingsRequestSchema = z
  .object({ enabled: z.boolean(), calendarId: z.string().min(1).max(1024).optional() })
  .refine((data) => !data.enabled || data.calendarId !== undefined, {
    message: "Choose a calendar to turn sync on",
    path: ["calendarId"],
  });
export const PexelsKeyRequestSchema = z.object({
  apiKey: z.string().min(1),
});
export const SmtpSettingsRequestSchema = z.object({
  host: z.string().min(1),
  port: z.number().int().min(1).max(65535),
  user: z.string().min(1),
  password: z.string().min(1),
  from: z.string().min(1),
  secure: z.boolean(),
});

// Recipe images
export const PexelsPhotoSchema = z.object({
  id: z.number(),
  url: z.string(),
  thumbnail: z.string(),
  photographer: z.string(),
});
export const BulkFetchRecipeImagesRequestSchema = z.object({
  recipeIds: z.array(z.string().min(1)).max(50).optional(),
});
export const BulkFetchRecipeImagesResponseSchema = z.object({
  updated: z.number().int(),
  skipped: z.number().int(),
  failed: z.number().int(),
  totalMissing: z.number().int(),
  remainingMissing: z.number().int(),
});

// API response envelope
export const ApiResponseSchema = <T extends z.ZodType>(dataSchema: T) =>
  z.object({
    data: dataSchema.nullable(),
    error: z.object({ code: z.string(), message: z.string() }).nullable(),
  });

// Scheduled jobs
export const JobScheduleSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("interval"),
    everyMinutes: z.number().int().min(1),
  }),
  z.object({
    kind: z.literal("daily"),
    hour: z.number().int().min(0).max(23),
    minute: z.number().int().min(0).max(59),
  }),
  z.object({
    kind: z.literal("weekly"),
    dayOfWeek: z.number().int().min(0).max(6), // 0=Sun..6=Sat
    hour: z.number().int().min(0).max(23),
    minute: z.number().int().min(0).max(59),
  }),
]);

export const ScheduledJobSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  schedule: JobScheduleSchema,
  scheduleLabel: z.string(),
  timeZone: z.string(),
  lastStatus: z.enum(SCHEDULED_JOB_STATUSES).nullable(),
  lastStartedAt: z.string().nullable(),
  lastFinishedAt: z.string().nullable(),
  lastDurationMs: z.number().int().nullable(),
  lastSummary: z.string().nullable(),
  lastError: z.string().nullable(),
  nextRunAt: z.string(),
  running: z.boolean(),
});

// Automatic backups
export const BackupFrequencySchema = z.enum(BACKUP_FREQUENCIES);

export const BackupSettingsSchema = z.object({
  enabled: z.boolean(),
  frequency: BackupFrequencySchema,
  retentionCount: z.number().int().min(BACKUP_MIN_RETENTION).max(BACKUP_MAX_RETENTION),
  destinationDir: z.string().nullable(),
  envBackupDir: z.string().nullable(),
});

export const UpdateBackupSettingsSchema = z.object({
  enabled: z.boolean().optional(),
  frequency: BackupFrequencySchema.optional(),
  retentionCount: z.number().int().min(BACKUP_MIN_RETENTION).max(BACKUP_MAX_RETENTION).optional(),
  destinationDir: z.string().max(1024).nullable().optional(),
});

export const BackupEntrySchema = z.object({
  filename: z.string(),
  sizeBytes: z.number().int().min(0),
  createdAt: z.string(),
});

export const BackupLastRunSchema = z.object({
  status: z.enum(SCHEDULED_JOB_STATUSES).nullable(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  durationMs: z.number().int().nullable(),
  summary: z.string().nullable(),
  error: z.string().nullable(),
  integrityStatus: z.enum(["ok", "failed"]).nullable(),
  latestSizeBytes: z.number().int().min(0).nullable(),
});

export const BackupOverviewSchema = z.object({
  settings: BackupSettingsSchema,
  effectiveDestinationDir: z.string(),
  defaultDestinationDir: z.string(),
  sameDisk: z.boolean(),
  sameDiskWarning: z.string().nullable(),
  destinationWritable: z.boolean(),
  destinationError: z.string().nullable(),
  scheduleLabel: z.string(),
  timeZone: z.string(),
  nextRunAt: z.string().nullable(),
  lastRun: BackupLastRunSchema,
  backups: z.array(BackupEntrySchema),
});

export const RunBackupResponseSchema = z.object({
  job: ScheduledJobSchema,
  overview: BackupOverviewSchema,
});

// Update checks
export const UpdateCheckSettingsSchema = z.object({
  enabled: z.boolean(),
});

export const UpdateStatusSchema = z.object({
  currentVersion: z.string(),
  channel: z.enum(["stable", "prerelease"]),
  enabled: z.boolean(),
  updateAvailable: z.boolean(),
  latestVersion: z.string().nullable(),
  latestTag: z.string().nullable(),
  latestIsPrerelease: z.boolean().nullable(),
  releaseNotesUrl: z.string().nullable(),
  publishedAt: z.string().nullable(),
  lastCheckedAt: z.string().nullable(),
  lastOutcome: z.enum(UPDATE_CHECK_OUTCOMES).nullable(),
  lastNote: z.string().nullable(),
  nextCheckAt: z.string().nullable(),
});

export const UpdateCheckRunResponseSchema = z.object({
  job: ScheduledJobSchema,
  status: UpdateStatusSchema,
});

// Paired kitchen screens / devices
export const DeviceSchema = z.object({
  id: z.string(),
  name: z.string(),
  addedByMemberId: z.string().nullable(),
  addedByName: z.string().nullable(),
  lastSeenAt: z.string().nullable(),
  createdAt: z.string().nullable(),
  status: z.enum(DEVICE_STATUSES),
  pendingExpiresAt: z.string().nullable(),
});

export const CreateDeviceSchema = z.object({
  name: z.string().trim().min(1, "Enter a name for this screen").max(80, "Use 80 characters or fewer"),
});

export const CreateDeviceResponseSchema = z.object({
  device: DeviceSchema,
  code: z.string(),
  setupUrl: z.string(),
  expiresAt: z.string(),
});

export const PairDeviceSchema = z
  .object({
    code: z.string().trim().min(1).max(32).optional(),
    token: z.string().trim().min(1).max(256).optional(),
  })
  .refine((data) => Boolean(data.code) || Boolean(data.token), {
    message: "Enter a setup code or open a setup link",
  });

export const PairedDeviceSchema = z.object({
  device: z.object({ id: z.string(), name: z.string() }),
});

// A tablet that asks to become a kitchen screen, until a parent approves it
export const DeviceRequestStartedSchema = z.object({
  /** Shown on the tablet, and in its QR code. Useless without a login that may approve it. */
  code: z.string(),
  /** Stays on the tablet, which collects its access with it. */
  secret: z.string(),
  expiresAt: z.string(),
});

export const DeviceRequestSchema = z.object({
  code: z.string(),
  /** What the tablet says it is, such as "iPad" or "Android tablet". */
  deviceLabel: z.string(),
  expiresAt: z.string(),
});

export const ClaimDeviceRequestSchema = z.object({ secret: z.string().trim().min(1).max(256) });
export const DeviceRequestClaimSchema = z.object({ status: z.enum(["waiting", "paired"]) });

// AI assistant connections (MCP)
export const McpConnectionSchema = z.object({
  id: z.string(),
  name: z.string(),
  memberId: z.string(),
  memberName: z.string(),
  permissions: z.array(z.enum(ASSISTANT_PERMISSIONS)),
  // What is left of `permissions` under the member's current role, and what the assistant can really do.
  effectivePermissions: z.array(z.enum(ASSISTANT_PERMISSIONS)),
  createdByMemberId: z.string().nullable(),
  createdByName: z.string().nullable(),
  lastUsedAt: z.string().nullable(),
  createdAt: z.string(),
});

const ConnectionNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a name for this connection")
  .max(80, "Use 80 characters or fewer");
const ConnectionPermissionsSchema = z
  .array(z.enum(ASSISTANT_PERMISSIONS))
  .min(1, "Choose at least one thing the assistant can do")
  .max(ASSISTANT_PERMISSIONS.length);

export const CreateMcpConnectionSchema = z.object({
  name: ConnectionNameSchema,
  memberId: z.string().min(1, "Choose a family member"),
  permissions: ConnectionPermissionsSchema,
});

export const UpdateMcpConnectionSchema = z
  .object({ name: ConnectionNameSchema.optional(), permissions: ConnectionPermissionsSchema.optional() })
  .refine((data) => data.name !== undefined || data.permissions !== undefined, { message: "Nothing to change" });

export const CreateMcpConnectionResponseSchema = z.object({
  connection: McpConnectionSchema,
  // The only time the secret is sent. The server keeps just its hash.
  secret: z.string(),
});

export const AssistantActionSchema = z.object({
  id: z.string(),
  connectionId: z.string().nullable(),
  connectionName: z.string(),
  memberId: z.string().nullable(),
  memberName: z.string().nullable(),
  tool: z.string(),
  summary: z.string(),
  createdAt: z.string(),
});

// Pagination
export const PaginatedSchema = <T extends z.ZodType>(itemSchema: T) =>
  z.object({
    items: z.array(itemSchema),
    total: z.number(),
    page: z.number(),
    limit: z.number(),
  });
