import { z } from "zod";

/**
 * Ready-made sets a household can switch on in one tap, so nobody has to type or pick every small chore.
 * Adding a pack creates normal rows that can be edited or deleted afterwards. A pack is matched by name when
 * it's added, so changing an item's name here makes it a new item for households that already have the old one.
 */
export type StarterPackKind = "chores" | "rewards" | "lists" | "recipes";

interface PackBase {
  id: string;
  /** For a list pack this is also the name of the list it creates. */
  label: string;
  icon: string;
  description: string;
  /** Ticked from the start in the setup wizard. */
  recommended?: boolean;
}
export interface ChorePack extends PackBase {
  kind: "chores";
  items: { name: string; icon: string; pointsValue: number }[];
}
export interface RewardPack extends PackBase {
  kind: "rewards";
  /** Costs are in points: a cash price would depend on the household's currency. */
  items: { name: string; icon: string; cost: number }[];
}
export interface ListPack extends PackBase {
  kind: "lists";
  items: { name: string }[];
}
/** The recipes themselves are in the server's `lib/db/seed-recipes*.ts`, under the same names. */
export interface RecipePack extends PackBase {
  kind: "recipes";
  /** `minutes` is preparing and cooking together. */
  items: { name: string; minutes: number }[];
}
export type StarterPack = ChorePack | RewardPack | ListPack | RecipePack;

const names = (...items: string[]) => items.map((name) => ({ name }));

export const STARTER_PACKS: StarterPack[] = [
  {
    id: "daily-basics",
    kind: "chores",
    label: "Daily basics",
    icon: "🛏️",
    description: "Morning and bedtime habits for younger kids",
    recommended: true,
    items: [
      { name: "Make bed", icon: "🛏️", pointsValue: 5 },
      { name: "Brush teeth", icon: "🪥", pointsValue: 5 },
      { name: "Get dressed", icon: "👕", pointsValue: 5 },
      { name: "Put away toys", icon: "🧸", pointsValue: 5 },
    ],
  },
  {
    id: "kitchen-helper",
    kind: "chores",
    label: "Kitchen helper",
    icon: "🍽️",
    description: "Everything around a family meal",
    recommended: true,
    items: [
      { name: "Set the table", icon: "🍽️", pointsValue: 5 },
      { name: "Clear the table", icon: "🧹", pointsValue: 5 },
      { name: "Load the dishwasher", icon: "🍴", pointsValue: 10 },
      { name: "Wipe the counters", icon: "🧽", pointsValue: 5 },
    ],
  },
  {
    id: "school-routine",
    kind: "chores",
    label: "School routine",
    icon: "🎒",
    description: "Ready for tomorrow without the reminders",
    items: [
      { name: "Pack backpack", icon: "🎒", pointsValue: 5 },
      { name: "Read for 20 minutes", icon: "📚", pointsValue: 10 },
      { name: "Homework check", icon: "📝", pointsValue: 10 },
    ],
  },
  {
    id: "bedroom-laundry",
    kind: "chores",
    label: "Bedroom and laundry",
    icon: "🧺",
    description: "Weekly jobs for older kids",
    items: [
      { name: "Put away laundry", icon: "🧺", pointsValue: 10 },
      { name: "Vacuum bedroom", icon: "🧹", pointsValue: 10 },
      { name: "Change bedsheets", icon: "🛌", pointsValue: 15 },
    ],
  },
  {
    id: "pet-care",
    kind: "chores",
    label: "Pet care",
    icon: "🐾",
    description: "For homes with a cat, a dog or both",
    items: [
      { name: "Feed the pet", icon: "🐾", pointsValue: 5 },
      { name: "Walk the dog", icon: "🐕", pointsValue: 15 },
      { name: "Clean litter box", icon: "🐱", pointsValue: 10 },
    ],
  },
  {
    id: "outdoor",
    kind: "chores",
    label: "Outdoor",
    icon: "🌱",
    description: "Garden, plants and bins",
    items: [
      { name: "Mow the lawn", icon: "🌱", pointsValue: 20 },
      { name: "Water the plants", icon: "🪴", pointsValue: 5 },
      { name: "Take out the trash", icon: "🗑️", pointsValue: 5 },
      { name: "Rake leaves", icon: "🍂", pointsValue: 15 },
    ],
  },
  {
    id: "small-treats",
    kind: "rewards",
    label: "Small treats",
    icon: "🍦",
    description: "Quick wins, a few days of chores each",
    recommended: true,
    items: [
      { name: "Pick dessert", icon: "🍦", cost: 30 },
      { name: "Extra 30 minutes of screen time", icon: "📱", cost: 40 },
      { name: "Stay up 30 minutes later", icon: "🌙", cost: 40 },
      { name: "Choose the movie", icon: "🎬", cost: 50 },
    ],
  },
  {
    id: "big-goals",
    kind: "rewards",
    label: "Something to save for",
    icon: "🎯",
    description: "Bigger outings and treats, a few weeks each",
    items: [
      { name: "Friend sleepover", icon: "🏕️", cost: 200 },
      { name: "Trip to the pool", icon: "🏊", cost: 250 },
      { name: "Choose a new book or toy", icon: "🎁", cost: 300 },
      { name: "Day out of your choice", icon: "🎡", cost: 500 },
    ],
  },
  {
    id: "weekly-reset",
    kind: "lists",
    label: "Weekly reset",
    icon: "🧼",
    description: "Get the house ready for the week",
    recommended: true,
    items: names("Clear the fridge", "Plan the week's meals", "Wash bedding", "Empty all bins", "Check the calendar"),
  },
  {
    id: "weekend-trip",
    kind: "lists",
    label: "Weekend trip",
    icon: "🧳",
    description: "Packing for a couple of nights away",
    items: names("Clothes", "Pyjamas", "Toothbrushes", "Medicines", "Phone chargers", "Snacks for the drive", "Favourite toy"),
  },
  {
    id: "babysitter-notes",
    kind: "lists",
    label: "Babysitter notes",
    icon: "📋",
    description: "What to go over before you leave",
    items: names("Emergency numbers", "Allergies and medicines", "Dinner and snacks", "Bedtime routine", "Screen time rules"),
  },
  {
    id: "quick-weeknights",
    kind: "recipes",
    label: "Quick weeknights",
    icon: "⏱️",
    description: "Dinner in about half an hour",
    recommended: true,
    items: [
      { name: "Shrimp Tacos", minutes: 25 },
      { name: "Greek Salad with Grilled Chicken", minutes: 27 },
      { name: "Salmon with Roasted Vegetables", minutes: 28 },
      { name: "Honey Garlic Chicken Bowls", minutes: 30 },
      { name: "Beef and Broccoli Stir Fry", minutes: 30 },
      { name: "Korean Beef Bulgogi Bowls", minutes: 30 },
      { name: "Sheet Pan Sausage and Veggies", minutes: 35 },
    ],
  },
  {
    id: "kid-favourites",
    kind: "recipes",
    label: "Kid favourites",
    icon: "🧒",
    description: "Familiar food that most children eat",
    recommended: true,
    items: [
      { name: "Cheese Quesadillas", minutes: 13 },
      { name: "Tuna Mac and Cheese", minutes: 20 },
      { name: "Pita Pizzas", minutes: 20 },
      { name: "Turkey Sliders", minutes: 22 },
      { name: "Baked Chicken Tenders", minutes: 35 },
      { name: "Chicken Parmesan", minutes: 45 },
    ],
  },
  {
    id: "vegetarian",
    kind: "recipes",
    label: "Vegetarian",
    icon: "🥕",
    description: "No meat or fish",
    items: [
      { name: "Black Bean Tacos", minutes: 20 },
      { name: "Vegetable Fried Rice", minutes: 20 },
      { name: "Spinach and Ricotta Pasta", minutes: 20 },
      { name: "Chickpea Curry", minutes: 30 },
      { name: "Crispy Tofu Stir Fry", minutes: 30 },
      { name: "Lentil Soup", minutes: 50 },
    ],
  },
  {
    id: "slow-cooker",
    kind: "recipes",
    label: "Slow cooker",
    icon: "🍲",
    description: "Start it in the morning, eat in the evening",
    items: [
      { name: "Slow Cooker Salsa Chicken", minutes: 305 },
      { name: "Slow Cooker Vegetable Curry", minutes: 320 },
      { name: "Slow Cooker Chicken Noodle Soup", minutes: 375 },
      { name: "Slow Cooker Beef Chili", minutes: 380 },
      { name: "Slow Cooker Pulled Pork", minutes: 490 },
      { name: "Slow Cooker Beef Stew", minutes: 505 },
    ],
  },
  {
    id: "weekend-cooking",
    kind: "recipes",
    label: "Weekend cooking",
    icon: "👩‍🍳",
    description: "For a day with more time",
    items: [
      { name: "Pad Thai", minutes: 35 },
      { name: "Chicken Tikka Masala", minutes: 50 },
      { name: "Lasagna", minutes: 75 },
      { name: "Homemade Ramen", minutes: 85 },
      { name: "Beef Bourguignon", minutes: 145 },
    ],
  },
];

export const ApplyStarterPacksSchema = z.object({
  packs: z
    .array(
      z.object({
        id: z.enum(STARTER_PACKS.map((pack) => pack.id) as [string, ...string[]]),
        /** Names of the items to add. Leave out to add the whole pack. */
        items: z.array(z.string()).min(1).optional(),
      }),
    )
    .min(1)
    .max(STARTER_PACKS.length),
});
export type ApplyStarterPacks = z.infer<typeof ApplyStarterPacksSchema>;

/** How many of each were created. Anything the household already has is skipped and not counted. */
export const StarterPacksResultSchema = z.object({
  chores: z.number(),
  rewards: z.number(),
  lists: z.number(),
  recipes: z.number(),
});
export type StarterPacksResult = z.infer<typeof StarterPacksResultSchema>;
