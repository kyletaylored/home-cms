// The steps of the tour at /demo/, in order. This is the only file to edit to change the tour.
// Keep it in step with the app: apps/site/AGENTS.md says when. Describe only what is on `main`.

export interface TourStep {
  /** The step's address: /demo/#<id>. Keep it once published. */
  id: string;
  /** Short name in the list of steps */
  label: string;
  title: string;
  text: string;
  /** Things to find in the screenshot */
  look: string[];
  /** File in src/assets/screens without its width. Phones show the 375 px version of the same screen. */
  screen: string;
  width?: 1280 | 768;
  /** What the screenshot shows, for people who can't see it */
  alt: string;
  /** The docs page about it */
  doc: string;
}

export const TOUR: TourStep[] = [
  {
    id: "calendar",
    label: "Calendar",
    title: "Start with the week",
    text: "Events, dinners, tasks and chores share one calendar, so nobody has to ask what's happening on Sunday.",
    look: ["Each person has a colour, shown under the week", "Meals appear by themselves once they're planned"],
    screen: "calendar",
    alt: "The calendar in week view. Most days show a planned dinner, and Sunday has soccer practice and library books to return.",
    doc: "features/calendar/",
  },
  {
    id: "planner",
    label: "Meal planner",
    title: "Decide dinner once",
    text: "Put recipes, leftovers or a night out on each day. When you run out of ideas, Fill my week picks for the empty days.",
    look: ["Fill my week, at the top", "Thursday's leftovers come from Monday's quesadillas", "The bars show which food groups the week still needs"],
    screen: "planner",
    alt: "The weekly planner, with dinners from Monday to Saturday and bars for protein, vegetables and grains.",
    doc: "features/meal-planner/",
  },
  {
    id: "recipes",
    label: "Recipes",
    title: "Keep the recipes you like",
    text: "Type them in, import one from a web page, or have AI write one with your own key. Everyone can rate what you cook.",
    look: ["Cooking times and difficulty at a glance", "Ingredients grouped by part of the dish"],
    screen: "recipe-detail",
    alt: "A cheese quesadilla recipe with a photo, cooking times, ingredients and numbered steps.",
    doc: "features/recipe-library/",
  },
  {
    id: "shopping",
    label: "Shopping",
    title: "Take the list to the shop",
    text: "The week's dinners turn into one shopping list, with amounts added up. Ticks show for everyone, so two people don't both buy milk.",
    look: ["“Check amount” marks quantities it couldn't add up"],
    screen: "shopping",
    alt: "The shopping list for the week: butter, cheddar, milk and more, each with an amount and a box to tick.",
    doc: "features/shopping-list/",
  },
  {
    id: "lists",
    label: "Lists",
    title: "Write everything else down",
    text: "Packing, weekend jobs, birthday ideas. Make a list for anything, or start from a ready-made pack.",
    look: ["Add a pack, for a list that is already filled in"],
    screen: "lists",
    alt: "Two lists side by side, a camping trip and packing for Grandma's, with items to tick off.",
    doc: "features/shopping-list/#your-own-lists",
  },
  {
    id: "chores",
    label: "Chores",
    title: "See whose turn it is",
    text: "Today's chores, grouped by person, on big cards that children can tap themselves. Chores can repeat and take turns.",
    look: ["What each chore is worth, in points or money", "Undo, for when a bed turns out not to be made"],
    screen: "chores",
    alt: "Today's chores. Kid 2 still has to make the bed and clean the room, and three chores are done.",
    doc: "features/chores-and-rewards/",
  },
  {
    id: "rewards",
    label: "Rewards",
    title: "Make it worth it",
    text: "Points and pocket money add up, and each person sees how close they are to a reward. Redeeming one takes the parent PIN.",
    look: ["Record payout, for when you hand over pocket money"],
    screen: "rewards",
    alt: "Each person's balance, above three rewards: extra screen time, picking a movie and an ice cream trip.",
    doc: "features/chores-and-rewards/#spend-it",
  },
  {
    id: "family",
    label: "Family",
    title: "Remember who can't have what",
    text: "Note the foods each person avoids. Fill my week never picks those, and recipes that contain them get a flag.",
    look: ["Kid 2 avoids shrimp and scallops", "Children don't need a login"],
    screen: "family",
    alt: "The family page: a parent and two children, with the foods each child avoids.",
    doc: "features/family/",
  },
  {
    id: "kitchen-screen",
    label: "Kitchen screen",
    title: "Put it on the wall",
    text: "Scan a code with a spare tablet and it becomes the family screen, with a shorter menu that leaves out Settings. Nobody signs in on it, and you can remove it from your phone.",
    look: ["You choose what the Home screen shows"],
    screen: "kiosk",
    alt: "The Home screen on a tablet, with today's plans, chores due and the time.",
    doc: "features/kitchen-screen/",
    width: 768,
  },
  {
    id: "assistants",
    label: "AI assistants",
    title: "Ask an assistant to help",
    text: "Connect Claude to add to a list or plan dinner for you. You choose what it can see and change, and each change is written down. It works from a computer on your home network.",
    look: ["What this assistant can see and change", "Every change it made, with the time"],
    screen: "assistants",
    alt: "The AI assistants part of Settings, with one connected assistant and a list of the changes it made to a birthday party list.",
    doc: "features/ai-assistants/",
  },
];
