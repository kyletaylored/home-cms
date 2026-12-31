import type { ComponentRole } from "@home-cms/shared";
import type { SeedComponent, SeedRecipe } from "./seed-recipes";

/** One part of a recipe. An ingredient is its catalog name, how much, and `true` when it can be left out. */
function part(
  role: ComponentRole,
  label: string,
  items: [name: string, quantity: string, optional?: boolean][],
  swappable = false,
): Omit<SeedComponent, "sortOrder"> {
  return {
    role,
    label,
    swappable,
    ingredients: items.map(([catalogName, quantity, optional]) => ({ catalogName, quantity, optional })),
  };
}
const parts = (...all: Omit<SeedComponent, "sortOrder">[]): SeedComponent[] =>
  all.map((component, sortOrder) => ({ ...component, sortOrder }));

/** Recipes that only come with a pack. The demo and `db:seed` have the ones in `seed-recipes.ts`. */
export const MORE_RECIPES: SeedRecipe[] = [
  // Kid favourites
  {
    name: "Pita Pizzas",
    description: "Everyone tops their own. Pita bread makes a crisp base in ten minutes.",
    servings: 4,
    prepMinutes: 10,
    cookMinutes: 10,
    complexity: 1,
    kidFriendly: true,
    cuisine: "italian",
    foodGroups: ["grain", "dairy", "vegetable"],
    tags: ["quick", "vegetarian", "kids-can-help"],
    instructions: `1. Heat the oven to 425°F (220°C).
2. Put the pita breads on a baking sheet and spread each with pasta sauce.
3. Sprinkle over the mozzarella.
4. Slice the bell pepper and mushrooms thinly, and let everyone add their own toppings.
5. Bake 8–10 minutes, until the edges are crisp and the cheese bubbles.
6. Cool for 2 minutes before cutting into wedges.`,
    components: parts(
      part("grain-base", "Pita bases", [["pita bread", "4"], ["pasta sauce", "1 cup"], ["mozzarella cheese", "2 cups"]]),
      part("topping", "Toppings", [["bell pepper", "1", true], ["mushrooms", "1 cup", true]], true),
    ),
  },
  {
    name: "Baked Chicken Tenders",
    description: "Crunchy breaded chicken strips from the oven, with a honey mustard dip.",
    servings: 4,
    prepMinutes: 15,
    cookMinutes: 20,
    complexity: 2,
    kidFriendly: true,
    cuisine: "american",
    foodGroups: ["protein", "grain"],
    tags: ["baked", "weeknight"],
    instructions: `1. Heat the oven to 425°F (220°C) and line a baking sheet.
2. Cut the chicken into strips.
3. Put the flour in one bowl, the beaten eggs in a second, and the panko with the paprika and salt in a third.
4. Coat each strip in flour, then egg, then crumbs, and lay it on the sheet.
5. Drizzle with the oil and bake 18–20 minutes, turning once, until golden and 165°F (74°C) inside.
6. Stir the honey, mustard and mayonnaise together and serve it as a dip.`,
    components: parts(
      part("protein-main", "Breaded chicken", [
        ["chicken breast", "1.5 lb"],
        ["all-purpose flour", "0.5 cup"],
        ["eggs", "2"],
        ["panko bread crumbs", "1.5 cups"],
        ["paprika", "1 tsp"],
        ["salt", "1 tsp"],
        ["olive oil", "2 tbsp"],
      ]),
      part("sauce-glaze", "Honey mustard dip", [["honey", "2 tbsp"], ["mustard", "2 tbsp"], ["mayonnaise", "0.25 cup"]], true),
    ),
  },
  {
    name: "Turkey Sliders",
    description: "Small juicy turkey burgers with melted cheddar, sized for little hands.",
    servings: 4,
    prepMinutes: 10,
    cookMinutes: 12,
    complexity: 2,
    kidFriendly: true,
    cuisine: "american",
    foodGroups: ["protein", "grain", "dairy"],
    tags: ["quick", "weeknight"],
    instructions: `1. Mix the turkey, bread crumbs, garlic powder, onion powder and salt, and shape into 8 small patties.
2. Heat the oil in a large skillet over medium heat.
3. Cook the patties 4–5 minutes on each side, until 165°F (74°C) inside.
4. Top with the cheddar, cover, and leave 1 minute to melt.
5. Cut the buns to the size of the patties and warm them.
6. Fill with the patties and whatever toppings each person likes.`,
    components: parts(
      part("protein-main", "Turkey patties", [
        ["ground turkey", "1 lb"],
        ["bread crumbs", "0.33 cup"],
        ["garlic powder", "0.5 tsp"],
        ["onion powder", "0.5 tsp"],
        ["salt", "0.75 tsp"],
        ["olive oil", "1 tbsp"],
        ["cheddar cheese", "4 slices"],
      ]),
      part("grain-base", "Buns", [["hamburger buns", "4"]]),
      part("topping", "Toppings", [["tomato", "1", true], ["iceberg lettuce", "4 leaves", true], ["ketchup", "2 tbsp", true]], true),
    ),
  },
  // Vegetarian
  {
    name: "Chickpea Curry",
    description: "Creamy coconut and tomato curry from the pantry, on the table in half an hour.",
    servings: 4,
    prepMinutes: 10,
    cookMinutes: 20,
    complexity: 2,
    kidFriendly: true,
    cuisine: "indian",
    foodGroups: ["protein", "vegetable", "grain"],
    tags: ["vegetarian", "vegan", "weeknight"],
    instructions: `1. Start cooking the basmati rice.
2. Heat the oil in a deep pan and soften the chopped onion for 5 minutes.
3. Add the garlic, ginger, curry powder and cumin, and stir for 1 minute.
4. Add the diced tomatoes, coconut milk and drained canned chickpeas.
5. Simmer 12–15 minutes, until thick.
6. Stir in the spinach until it wilts, and season with salt.
7. Serve over the rice.`,
    components: parts(
      part("protein-main", "Curry", [
        ["chickpeas", "2 cans"],
        ["onion", "1"],
        ["garlic", "3 cloves"],
        ["ginger", "1 tbsp"],
        ["curry powder", "2 tbsp"],
        ["cumin", "1 tsp"],
        ["diced tomatoes", "1 can"],
        ["coconut milk", "1 can"],
        ["spinach", "4 cups"],
        ["vegetable oil", "1 tbsp"],
        ["salt", "1 tsp"],
      ]),
      part("grain-base", "Rice", [["basmati rice", "1.5 cups"]], true),
    ),
  },
  {
    name: "Black Bean Tacos",
    description: "Smoky beans, crunchy cabbage and a squeeze of lime.",
    servings: 4,
    prepMinutes: 10,
    cookMinutes: 10,
    complexity: 1,
    kidFriendly: true,
    cuisine: "mexican",
    foodGroups: ["protein", "vegetable", "grain", "fat"],
    tags: ["vegetarian", "quick", "weeknight"],
    instructions: `1. Drain the canned black beans.
2. Heat the oil in a skillet, add the chili powder and cumin, and stir for 30 seconds.
3. Add the beans and a splash of water. Simmer 5 minutes, mashing a few of them.
4. Shred the cabbage and toss it with the lime juice and salt.
5. Warm the tortillas.
6. Fill them with beans, cabbage and sliced avocado, and top with salsa.`,
    components: parts(
      part("protein-main", "Smoky beans", [
        ["black beans", "2 cans"],
        ["chili powder", "1 tsp"],
        ["cumin", "1 tsp"],
        ["olive oil", "1 tbsp"],
      ]),
      part("grain-base", "Tortillas", [["corn tortillas", "8"]]),
      part("topping", "Toppings", [
        ["cabbage", "2 cups"],
        ["lime", "1"],
        ["salt", "0.5 tsp"],
        ["avocado", "1"],
        ["salsa", "0.5 cup", true],
      ], true),
    ),
  },
  {
    name: "Vegetable Fried Rice",
    description: "The best use for yesterday's rice, with egg and whatever vegetables are in the freezer.",
    servings: 4,
    prepMinutes: 10,
    cookMinutes: 10,
    complexity: 2,
    kidFriendly: true,
    cuisine: "chinese",
    foodGroups: ["grain", "vegetable", "protein"],
    tags: ["vegetarian", "quick", "leftovers"],
    instructions: `1. Heat 1 tablespoon of the oil in a wok or large skillet over high heat.
2. Scramble the eggs until just set, then take them out.
3. Add the rest of the oil and fry the frozen vegetables for 3 minutes.
4. Add the garlic and the cooked, cold rice, and break up any lumps.
5. Fry 4–5 minutes, until the rice is hot all the way through.
6. Stir in the soy sauce, sesame oil and eggs, and top with green onion.`,
    components: parts(
      part("grain-base", "Fried rice", [
        ["white rice", "4 cups, cooked and cold"],
        ["eggs", "3"],
        ["garlic", "2 cloves"],
        ["soy sauce", "3 tbsp"],
        ["sesame oil", "1 tsp"],
        ["vegetable oil", "2 tbsp"],
      ]),
      part("vegetable", "Vegetables", [["frozen mixed vegetables", "2 cups"], ["green onion", "2"]], true),
    ),
  },
  {
    name: "Lentil Soup",
    description: "A thick, warming soup that is even better the next day.",
    servings: 6,
    prepMinutes: 15,
    cookMinutes: 35,
    complexity: 2,
    kidFriendly: true,
    cuisine: "mediterranean",
    foodGroups: ["protein", "vegetable"],
    tags: ["vegetarian", "vegan", "soup", "freezes-well"],
    instructions: `1. Heat the oil in a large pot and soften the chopped onion, carrots and celery for 8 minutes.
2. Add the garlic, cumin and paprika, and stir for 1 minute.
3. Rinse the lentils and add them with the diced tomatoes and broth.
4. Bring to a boil, then simmer 30–35 minutes, until the lentils are soft.
5. Blend a cup of the soup and stir it back in to thicken it.
6. Season with lemon juice and salt.`,
    components: parts(
      part("protein-main", "Soup", [
        ["lentils", "1.5 cups"],
        ["onion", "1"],
        ["carrots", "2"],
        ["celery", "2 stalks"],
        ["garlic", "3 cloves"],
        ["diced tomatoes", "1 can"],
        ["vegetable broth", "6 cups"],
        ["cumin", "2 tsp"],
        ["paprika", "1 tsp"],
        ["olive oil", "2 tbsp"],
        ["lemon", "0.5"],
        ["salt", "1 tsp"],
      ]),
      part("side", "On the side", [["bread", "6 slices", true]], true),
    ),
  },
  {
    name: "Crispy Tofu Stir Fry",
    description: "Golden tofu and crisp vegetables in a sweet soy glaze.",
    servings: 4,
    prepMinutes: 15,
    cookMinutes: 15,
    complexity: 3,
    kidFriendly: false,
    cuisine: "asian",
    foodGroups: ["protein", "vegetable", "grain"],
    tags: ["vegetarian", "vegan", "stir-fry"],
    instructions: `1. Start cooking the jasmine rice.
2. Pat the tofu dry, cut it into cubes and toss it in 2 tablespoons of the cornstarch.
3. Fry the tofu in the oil 8 minutes, turning, until golden. Take it out.
4. Stir-fry the broccoli, bell pepper and snap peas 4 minutes.
5. Mix the soy sauce, maple syrup, rice vinegar, garlic, ginger and the rest of the cornstarch with 4 tablespoons of water.
6. Pour the sauce in and bubble for 1 minute, until glossy.
7. Fold in the tofu and serve over the rice.`,
    components: parts(
      part("protein-main", "Crispy tofu", [["tofu", "1 block, firm"], ["cornstarch", "3 tbsp"], ["vegetable oil", "2 tbsp"]]),
      part("vegetable", "Vegetables", [["broccoli", "2 cups"], ["red bell pepper", "1"], ["snap peas", "1 cup"]], true),
      part("sauce-glaze", "Sweet soy glaze", [
        ["soy sauce", "0.25 cup"],
        ["maple syrup", "2 tbsp"],
        ["rice vinegar", "1 tbsp"],
        ["garlic", "2 cloves"],
        ["ginger", "1 tsp"],
      ]),
      part("grain-base", "Rice", [["jasmine rice", "1.5 cups"]], true),
    ),
  },
  {
    name: "Spinach and Ricotta Pasta",
    description: "Creamy, green and ready in the time the pasta takes to cook.",
    servings: 4,
    prepMinutes: 5,
    cookMinutes: 15,
    complexity: 1,
    kidFriendly: true,
    cuisine: "italian",
    foodGroups: ["grain", "dairy", "vegetable"],
    tags: ["vegetarian", "quick", "weeknight"],
    instructions: `1. Cook the penne in salted water. Keep 1 cup of the water before draining.
2. Heat the oil in the empty pot and cook the garlic for 1 minute.
3. Add the spinach and stir until it wilts.
4. Take the pot off the heat. Stir in the ricotta, the lemon juice and half of the pasta water.
5. Toss the pasta through, with more of the water if it looks dry.
6. Finish with nutmeg and black pepper.`,
    components: parts(
      part("grain-base", "Pasta", [["penne", "1 lb"], ["salt", "1 tbsp"]]),
      part("sauce-glaze", "Spinach ricotta sauce", [
        ["spinach", "6 cups"],
        ["ricotta cheese", "1.5 cups"],
        ["garlic", "2 cloves"],
        ["olive oil", "2 tbsp"],
        ["lemon", "0.5"],
        ["nutmeg", "0.25 tsp", true],
        ["black pepper", "0.5 tsp"],
      ]),
    ),
  },
  // Slow cooker
  {
    name: "Slow Cooker Pulled Pork",
    description: "Ten minutes in the morning, tender barbecue sandwiches in the evening.",
    servings: 6,
    prepMinutes: 10,
    cookMinutes: 480,
    complexity: 2,
    kidFriendly: true,
    cuisine: "bbq",
    foodGroups: ["protein", "grain", "vegetable"],
    tags: ["slow-cooker", "make-ahead", "freezes-well"],
    instructions: `1. Rub the pork with the brown sugar, smoked paprika, garlic powder and salt.
2. Put the sliced onion in the slow cooker, with the pork on top.
3. Pour in the vinegar and half of the bbq sauce.
4. Cook on low for 7–8 hours, until the pork falls apart.
5. Shred it with two forks and stir in the rest of the sauce.
6. Serve in buns with shredded cabbage.`,
    components: parts(
      part("protein-main", "Pulled pork", [
        ["pork shoulder", "3 lb"],
        ["onion", "1"],
        ["brown sugar", "2 tbsp"],
        ["smoked paprika", "1 tbsp"],
        ["garlic powder", "2 tsp"],
        ["salt", "2 tsp"],
        ["apple cider vinegar", "0.25 cup"],
        ["bbq sauce", "1.5 cups"],
      ]),
      part("grain-base", "Buns", [["hamburger buns", "6"]], true),
      part("side", "Slaw", [["cabbage", "2 cups", true]], true),
    ),
  },
  {
    name: "Slow Cooker Beef Chili",
    description: "A big pot of mild chili. Put the hot sauce on the table for those who want it.",
    servings: 6,
    prepMinutes: 20,
    cookMinutes: 360,
    complexity: 2,
    kidFriendly: true,
    cuisine: "american",
    foodGroups: ["protein", "vegetable"],
    tags: ["slow-cooker", "make-ahead", "freezes-well"],
    instructions: `1. Brown the beef with the chopped onion in a skillet, then drain off the fat.
2. Put it in the slow cooker with the garlic, chopped bell pepper, crushed tomatoes and tomato paste.
3. Add the drained canned beans, chili powder, cumin, oregano and salt.
4. Cook on low for 6 hours, or on high for 3.
5. Taste, and season again if it needs it.
6. Serve with cheddar, sour cream and hot sauce.`,
    components: parts(
      part("protein-main", "Chili", [
        ["ground beef", "1.5 lb"],
        ["onion", "1"],
        ["garlic", "3 cloves"],
        ["bell pepper", "1"],
        ["crushed tomatoes", "1 large can"],
        ["tomato paste", "2 tbsp"],
        ["kidney beans", "2 cans"],
        ["chili powder", "2 tbsp"],
        ["cumin", "1 tbsp"],
        ["oregano", "1 tsp"],
        ["salt", "1.5 tsp"],
      ]),
      part("topping", "Toppings", [["cheddar cheese", "1 cup", true], ["sour cream", "0.5 cup", true], ["hot sauce", "to taste", true]], true),
    ),
  },
  {
    name: "Slow Cooker Salsa Chicken",
    description: "Four ingredients do most of the work. Eat it in tacos, over rice or on a salad.",
    servings: 6,
    prepMinutes: 5,
    cookMinutes: 300,
    complexity: 1,
    kidFriendly: true,
    cuisine: "mexican",
    foodGroups: ["protein", "vegetable", "grain"],
    tags: ["slow-cooker", "make-ahead"],
    instructions: `1. Put the thawed chicken in the slow cooker and sprinkle over the taco seasoning.
2. Add the drained canned black beans and corn, and pour over the salsa.
3. Cook on low for 5 hours, until the chicken is 165°F (74°C) inside and shreds easily.
4. Shred it with two forks and stir it through the sauce.
5. Serve in warm tortillas, with a squeeze of lime.`,
    components: parts(
      part("protein-main", "Salsa chicken", [
        ["chicken breast", "2 lb"],
        ["taco seasoning", "2 tbsp"],
        ["salsa", "2 cups"],
        ["black beans", "1 can"],
        ["canned corn", "1 can"],
      ]),
      part("grain-base", "Tortillas", [["flour tortillas", "8"], ["lime", "1", true]], true),
    ),
  },
  {
    name: "Slow Cooker Beef Stew",
    description: "Tender beef, potatoes and carrots in a rich gravy.",
    servings: 6,
    prepMinutes: 25,
    cookMinutes: 480,
    complexity: 3,
    kidFriendly: true,
    cuisine: "american",
    foodGroups: ["protein", "vegetable"],
    tags: ["slow-cooker", "comfort-food", "freezes-well"],
    instructions: `1. Toss the beef in the flour, salt and pepper.
2. Brown it in the oil, in batches, and put it in the slow cooker.
3. Add the chopped onion, carrots, celery and potatoes.
4. Stir the tomato paste into the broth and pour it over, with the thyme and bay leaves.
5. Cook on low for 8 hours, until the beef is tender.
6. Take out the bay leaves and stir in the peas for the last 10 minutes.`,
    components: parts(
      part("protein-main", "Beef and gravy", [
        ["beef chuck roast", "2 lb, in cubes"],
        ["all-purpose flour", "0.25 cup"],
        ["salt", "2 tsp"],
        ["black pepper", "1 tsp"],
        ["olive oil", "2 tbsp"],
        ["beef broth", "4 cups"],
        ["tomato paste", "2 tbsp"],
        ["thyme", "1 tsp"],
        ["bay leaves", "2"],
      ]),
      part("vegetable", "Vegetables", [
        ["potatoes", "1.5 lb"],
        ["carrots", "4"],
        ["celery", "2 stalks"],
        ["onion", "1"],
        ["frozen peas", "1 cup"],
      ], true),
    ),
  },
  {
    name: "Slow Cooker Chicken Noodle Soup",
    description: "The one to make when somebody has a cold.",
    servings: 6,
    prepMinutes: 15,
    cookMinutes: 360,
    complexity: 2,
    kidFriendly: true,
    cuisine: "american",
    foodGroups: ["protein", "vegetable", "grain"],
    tags: ["slow-cooker", "soup", "comfort-food"],
    instructions: `1. Put the thawed chicken, chopped onion, carrots, celery and garlic in the slow cooker.
2. Add the broth, thyme, bay leaves and salt.
3. Cook on low for 6 hours, until the chicken is 165°F (74°C) inside.
4. Take out the chicken and bay leaves. Shred the chicken.
5. Turn to high, add the egg noodles and cook 10–15 minutes, until soft.
6. Put the chicken back and finish with parsley.`,
    components: parts(
      part("protein-main", "Soup", [
        ["chicken thighs", "1.5 lb, boneless"],
        ["chicken broth", "8 cups"],
        ["garlic", "3 cloves"],
        ["thyme", "1 tsp"],
        ["bay leaves", "2"],
        ["salt", "1.5 tsp"],
      ]),
      part("vegetable", "Vegetables", [["onion", "1"], ["carrots", "3"], ["celery", "3 stalks"], ["parsley", "0.25 cup", true]]),
      part("grain-base", "Noodles", [["egg noodles", "8 oz"]], true),
    ),
  },
  {
    name: "Slow Cooker Vegetable Curry",
    description: "Sweet potato and cauliflower in a mild coconut curry.",
    servings: 6,
    prepMinutes: 20,
    cookMinutes: 300,
    complexity: 2,
    kidFriendly: true,
    cuisine: "indian",
    foodGroups: ["vegetable", "protein", "grain"],
    tags: ["slow-cooker", "vegetarian", "vegan"],
    instructions: `1. Peel the sweet potatoes and cut them into large cubes. Cut the cauliflower into florets.
2. Put them in the slow cooker with the chopped onion, garlic and ginger.
3. Stir the curry powder, turmeric and salt into the coconut milk and diced tomatoes, and pour it over.
4. Add the drained canned chickpeas.
5. Cook on low for 5 hours, until the vegetables are soft.
6. Serve over basmati rice with cilantro.`,
    components: parts(
      part("vegetable", "Curry", [
        ["sweet potatoes", "2"],
        ["cauliflower", "1 head"],
        ["onion", "1"],
        ["garlic", "3 cloves"],
        ["ginger", "1 tbsp"],
        ["chickpeas", "1 can"],
        ["coconut milk", "1 can"],
        ["diced tomatoes", "1 can"],
        ["curry powder", "2 tbsp"],
        ["turmeric", "1 tsp"],
        ["salt", "1.5 tsp"],
        ["cilantro", "0.25 cup", true],
      ]),
      part("grain-base", "Rice", [["basmati rice", "2 cups"]], true),
    ),
  },
];
