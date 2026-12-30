export const CUISINES = [
  "american",
  "chinese",
  "japanese",
  "korean",
  "thai",
  "indian",
  "mexican",
  "italian",
  "mediterranean",
  "french",
  "greek",
  "middle-eastern",
  "latin-american",
  "bbq",
  "asian",
  "other",
] as const;
export type Cuisine = (typeof CUISINES)[number];

export const INGREDIENT_CATEGORIES = [
  "staple",
  "spice",
  "pantry",
  "fresh",
  "protein",
  "grain",
  "dairy",
  "other",
] as const;
export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];

// 'fresh' | 'protein' | 'grain' | 'dairy' | 'other' → need to buy
// 'staple' | 'spice' | 'pantry' → check pantry
export const NEED_TO_BUY_CATEGORIES: IngredientCategory[] = [
  "fresh",
  "protein",
  "grain",
  "dairy",
  "other",
];
export const CHECK_PANTRY_CATEGORIES: IngredientCategory[] = [
  "staple",
  "spice",
  "pantry",
];

export const FOOD_GROUPS = [
  "protein",
  "vegetable",
  "grain",
  "dairy",
  "fruit",
  "fat",
] as const;
export type FoodGroup = (typeof FOOD_GROUPS)[number];

export const COMPONENT_ROLES = [
  "protein-main",
  "grain-base",
  "vegetable",
  "sauce-glaze",
  "topping",
  "side",
  "other",
] as const;
export type ComponentRole = (typeof COMPONENT_ROLES)[number];

export const MEAL_SLOTS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

export const MEAL_ENTRY_KINDS = ["recipe", "leftovers", "freeform"] as const;
export type MealEntryKind = (typeof MEAL_ENTRY_KINDS)[number];

export const AVOIDANCE_SEVERITIES = ["dislike", "avoid"] as const;
export type AvoidanceSeverity = (typeof AVOIDANCE_SEVERITIES)[number];

export const INGREDIENT_CATEGORY_LABELS: Record<IngredientCategory, string> = {
  protein: "Protein",
  dairy: "Dairy",
  fresh: "Produce & fresh",
  grain: "Grains & bread",
  pantry: "Pantry",
  spice: "Spices & seasonings",
  staple: "Staples",
  other: "Other",
};

export const COMMON_ALLERGEN_SLUGS = [
  "dairy",
  "eggs",
  "peanuts",
  "tree-nuts",
  "shellfish",
  "fish",
  "gluten",
  "soy",
  "sesame",
] as const;

export const COMPLEXITY_LABELS: Record<number, string> = {
  1: "Open & heat",
  2: "Simple one-pan",
  3: "Moderate",
  4: "Multi-step",
  5: "Advanced",
};

export const COMPLEXITY_COLORS: Record<string, { bg: string; text: string }> = {
  low: { bg: "bg-green-100", text: "text-green-800" }, // 1–2
  medium: { bg: "bg-amber-100", text: "text-amber-800" }, // 3
  high: { bg: "bg-red-100", text: "text-red-800" }, // 4–5
};

export function complexityLevel(n: number): "low" | "medium" | "high" {
  if (n <= 2) return "low";
  if (n === 3) return "medium";
  return "high";
}

export const CHORE_RECURRENCES = ["once", "daily", "weekly"] as const;
export type ChoreRecurrence = (typeof CHORE_RECURRENCES)[number];

export const CHORE_ROTATION_MODES = ["none", "per_completion", "weekly"] as const;
export type ChoreRotationMode = (typeof CHORE_ROTATION_MODES)[number];

// Shared by chores' pointsValue/currencyValueCents split and rewards' costType,
// so a chore or reward can be priced in either "bank."
export const REWARD_CURRENCIES = ["points", "currency"] as const;
export type RewardCurrency = (typeof REWARD_CURRENCIES)[number];

export const BANK_TRANSACTION_TYPES = ["redemption", "payout", "adjustment"] as const;
export type BankTransactionType = (typeof BANK_TRANSACTION_TYPES)[number];

/** The most days one calendar request may cover, both ends included. The month view needs 42. */
export const CALENDAR_RANGE_MAX_DAYS = 62;

// A calendar_events row with sourceType=null is a standalone event (school
// play, birthday) — chores are never represented here (see calendar_events'
// schema comment), so this list only covers what actually syncs to Google.
export const CALENDAR_SOURCE_TYPES = ["meal_plan_entry", "task"] as const;
export type CalendarSourceType = (typeof CALENDAR_SOURCE_TYPES)[number];

export const CALENDAR_SYNC_CONFLICT_SIDES = ["local", "google"] as const;
export type CalendarSyncConflictSide = (typeof CALENDAR_SYNC_CONFLICT_SIDES)[number];

export const SCHEDULED_JOB_STATUSES = ["running", "success", "skipped", "failed"] as const;
export type ScheduledJobStatus = (typeof SCHEDULED_JOB_STATUSES)[number];

export const UPDATE_CHECK_OUTCOMES = [
  "up_to_date",
  "update_available",
  "unavailable",
  "skipped",
] as const;
export type UpdateCheckOutcome = (typeof UPDATE_CHECK_OUTCOMES)[number];

export const BACKUP_FREQUENCIES = ["hourly", "daily", "weekly"] as const;
export type BackupFrequency = (typeof BACKUP_FREQUENCIES)[number];
export const BACKUP_MIN_RETENTION = 1;
export const BACKUP_MAX_RETENTION = 90;
export const BACKUP_DEFAULT_RETENTION = 7;

export const DEVICE_STATUSES = ["pending", "paired", "expired"] as const;
export type DeviceStatus = (typeof DEVICE_STATUSES)[number];
export const DEVICE_PAIRING_CODE_LENGTH = 6;
export const DEVICE_PAIRING_TTL_MINUTES = 10;

/** Settings > Custom code. Room for several tools' snippets and a long stylesheet, but it is sent with every page. */
export const CUSTOM_CODE_MAX_LENGTH = 50_000;

/** The Kids Mode PIN is this many digits, so a keypad can't know when it is complete: it needs a Confirm button. */
export const KIDS_PIN_MIN_LENGTH = 4;
export const KIDS_PIN_MAX_LENGTH = 6;

/**
 * What an AI assistant's connection may do. "write" adds and changes things; "delete" is one switch for every area that
 * the connection can already change. Settings, users, keys, PINs, backups and spending have no permission, because no
 * assistant can reach them.
 */
export const ASSISTANT_PERMISSIONS = [
  "calendar:read",
  "meals:read",
  "meals:write",
  "recipes:read",
  "recipes:write",
  "lists:read",
  "lists:write",
  "tasks:read",
  "tasks:write",
  "chores:read",
  "chores:write",
  "balances:read",
  "delete",
] as const;
export type AssistantPermission = (typeof ASSISTANT_PERMISSIONS)[number];

/** The log of what assistants changed keeps this many days, and never more than this many rows. */
export const ASSISTANT_ACTION_RETENTION_DAYS = 90;
export const ASSISTANT_ACTION_MAX_ROWS = 1000;
