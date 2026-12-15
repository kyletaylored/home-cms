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

// Shared by chores' pointsValue/currencyValueCents split and rewards' costType,
// so a chore or reward can be priced in either "bank."
export const REWARD_CURRENCIES = ["points", "currency"] as const;
export type RewardCurrency = (typeof REWARD_CURRENCIES)[number];

export const BANK_TRANSACTION_TYPES = ["redemption", "payout", "adjustment"] as const;
export type BankTransactionType = (typeof BANK_TRANSACTION_TYPES)[number];

// A calendar_events row with sourceType=null is a standalone event (school
// play, birthday) — chores are never represented here (see calendar_events'
// schema comment), so this list only covers what actually syncs to Google.
export const CALENDAR_SOURCE_TYPES = ["meal_plan_entry", "task"] as const;
export type CalendarSourceType = (typeof CALENDAR_SOURCE_TYPES)[number];

export const CALENDAR_SYNC_CONFLICT_SIDES = ["local", "google"] as const;
export type CalendarSyncConflictSide = (typeof CALENDAR_SYNC_CONFLICT_SIDES)[number];

// Family member colors: the only color in the UI that means "who". Muted enough to sit beside the
// leaf-green brand on warm neutrals, distinct enough to tell people apart as a small dot, and dark
// enough (>= 4.5:1) for white initials on top. The first entry is the default for a new member;
// every insert path (setup, users API, family-members API, backfill) writes it explicitly rather
// than relying on family_members.avatar_color's older DB default.
export const MEMBER_COLORS = [
  "#4c78a6", // slate blue (default)
  "#2a8277", // teal
  "#538035", // moss
  "#9b6a21", // honey
  "#b95835", // terracotta
  "#c04d5e", // raspberry
  "#a05c9e", // plum
  "#7364b8", // violet
  "#8a6d4b", // walnut
  "#5f6b73", // slate
] as const;
export const DEFAULT_MEMBER_COLOR = MEMBER_COLORS[0];
