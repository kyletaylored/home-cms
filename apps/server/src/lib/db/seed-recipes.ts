import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { db } from "./client";
import {
  recipes,
  recipeComponents,
  ingredients,
  ingredientCatalog,
  settings,
  DEFAULT_SETTINGS,
} from "./schema";
import type { ComponentRole, Cuisine, FoodGroup } from "@home-cms/shared";

interface SeedIngredient {
  catalogName: string;
  quantity: string;
  optional?: boolean;
}

export interface SeedComponent {
  role: ComponentRole;
  label: string;
  swappable?: boolean;
  sortOrder: number;
  ingredients: SeedIngredient[];
}

export interface SeedRecipe {
  name: string;
  description: string;
  instructions: string;
  servings: number;
  prepMinutes: number;
  cookMinutes: number;
  complexity: number;
  kidFriendly: boolean;
  cuisine: Cuisine;
  foodGroups: FoodGroup[];
  tags: string[];
  components: SeedComponent[];
}

export const RECIPES: SeedRecipe[] = [
  {
    name: "Cheese Quesadillas",
    description: "Crisp, golden tortillas stuffed with melted cheddar — ready in ten minutes flat.",
    servings: 4,
    prepMinutes: 5,
    cookMinutes: 8,
    complexity: 1,
    kidFriendly: true,
    cuisine: "mexican",
    foodGroups: ["dairy", "grain"],
    tags: ["quick", "vegetarian", "weeknight"],
    instructions: `1. Lay 4 flour tortillas flat on a cutting board.
2. Sprinkle shredded cheddar cheese evenly over one half of each tortilla.
3. Fold each tortilla over to form a half-moon.
4. Heat a large skillet over medium heat and melt a pat of butter.
5. Cook each quesadilla 2–3 minutes per side, pressing gently with a spatula, until golden and the cheese is fully melted.
6. Transfer to a cutting board and let rest 1 minute before slicing into wedges.
7. Serve warm with salsa or sour cream on the side.`,
    components: [
      {
        role: "protein-main",
        label: "Cheddar-stuffed tortillas",
        sortOrder: 0,
        ingredients: [
          { catalogName: "flour tortillas", quantity: "4" },
          { catalogName: "cheddar cheese", quantity: "2 cups" },
          { catalogName: "butter", quantity: "1 tbsp" },
        ],
      },
      {
        role: "side",
        label: "Dipping sauces",
        swappable: true,
        sortOrder: 1,
        ingredients: [
          { catalogName: "salsa", quantity: "0.5 cup", optional: true },
          { catalogName: "sour cream", quantity: "0.5 cup", optional: true },
        ],
      },
    ],
  },
  {
    name: "Tuna Mac and Cheese",
    description: "A creamy stovetop classic that stretches a couple of cans of tuna into a full family dinner.",
    servings: 4,
    prepMinutes: 5,
    cookMinutes: 15,
    complexity: 1,
    kidFriendly: true,
    cuisine: "american",
    foodGroups: ["protein", "grain", "dairy"],
    tags: ["comfort-food", "pantry-friendly", "weeknight"],
    instructions: `1. Bring a large pot of salted water to a boil and cook macaroni according to package directions.
2. Drain the macaroni and return it to the pot.
3. Drain 2 cans of tuna and flake it with a fork.
4. Stir the milk, cheddar cheese, and a pinch of salt into the hot macaroni over low heat until the cheese melts into a smooth sauce.
5. Fold in the flaked tuna and stir to combine.
6. Simmer 2 minutes, stirring occasionally, until heated through.
7. Top with panko bread crumbs for crunch if desired and serve immediately.`,
    components: [
      {
        role: "grain-base",
        label: "Cheese sauce macaroni",
        sortOrder: 0,
        ingredients: [
          { catalogName: "macaroni", quantity: "1 lb" },
          { catalogName: "milk", quantity: "1.5 cups" },
          { catalogName: "cheddar cheese", quantity: "2 cups" },
          { catalogName: "salt", quantity: "0.5 tsp" },
        ],
      },
      {
        role: "protein-main",
        label: "Tuna",
        sortOrder: 1,
        ingredients: [{ catalogName: "canned tuna", quantity: "2 cans" }],
      },
      {
        role: "topping",
        label: "Crunchy topping",
        swappable: true,
        sortOrder: 2,
        ingredients: [
          { catalogName: "panko bread crumbs", quantity: "0.25 cup", optional: true },
        ],
      },
    ],
  },
  {
    name: "Honey Garlic Chicken Bowls",
    description: "Sticky-sweet chicken thighs glazed in honey garlic sauce over rice with steamed broccoli.",
    servings: 4,
    prepMinutes: 10,
    cookMinutes: 20,
    complexity: 2,
    kidFriendly: true,
    cuisine: "american",
    foodGroups: ["protein", "vegetable", "grain"],
    tags: ["weeknight", "one-pan", "family-favorite"],
    instructions: `1. Cook jasmine rice according to package directions and keep warm.
2. Cut chicken thighs into bite-sized pieces and season lightly with salt.
3. Heat a large skillet over medium-high heat and sear the chicken until golden and cooked through, about 6–8 minutes.
4. In a small bowl, whisk together soy sauce, honey, garlic powder, and sesame oil.
5. Pour the sauce over the chicken and simmer 2–3 minutes until it thickens into a glaze.
6. Meanwhile, steam the broccoli florets until bright green and tender-crisp, about 5 minutes.
7. In a separate small saucepan, whisk honey, soy sauce, garlic powder, and cornstarch over low heat until thickened into an extra glaze.
8. Divide rice between bowls, top with glazed chicken and steamed broccoli, and drizzle with the extra glaze.`,
    components: [
      {
        role: "protein-main",
        label: "Honey garlic chicken",
        sortOrder: 0,
        ingredients: [
          { catalogName: "chicken thighs", quantity: "1.5 lb" },
          { catalogName: "soy sauce", quantity: "3 tbsp" },
          { catalogName: "honey", quantity: "3 tbsp" },
          { catalogName: "garlic powder", quantity: "1 tsp" },
          { catalogName: "sesame oil", quantity: "1 tbsp" },
        ],
      },
      {
        role: "grain-base",
        label: "Steamed rice",
        sortOrder: 1,
        ingredients: [{ catalogName: "jasmine rice", quantity: "2 cups" }],
      },
      {
        role: "vegetable",
        label: "Steamed broccoli",
        sortOrder: 2,
        ingredients: [{ catalogName: "broccoli", quantity: "1 lb" }],
      },
      {
        role: "sauce-glaze",
        label: "Extra honey garlic glaze",
        swappable: true,
        sortOrder: 3,
        ingredients: [
          { catalogName: "honey", quantity: "2 tbsp" },
          { catalogName: "soy sauce", quantity: "2 tbsp" },
          { catalogName: "garlic powder", quantity: "0.5 tsp" },
          { catalogName: "cornstarch", quantity: "1 tsp" },
        ],
      },
    ],
  },
  {
    name: "Sheet Pan Sausage and Veggies",
    description: "Italian sausage roasted alongside bell peppers and zucchini on a single sheet pan.",
    servings: 4,
    prepMinutes: 10,
    cookMinutes: 25,
    complexity: 2,
    kidFriendly: true,
    cuisine: "american",
    foodGroups: ["protein", "vegetable", "fat"],
    tags: ["one-pan", "weeknight", "low-cleanup"],
    instructions: `1. Preheat the oven to 425°F (220°C) and line a sheet pan with foil.
2. Slice the italian sausage into thick coins.
3. Cut bell peppers and zucchini into bite-sized chunks, and slice the onion into wedges.
4. Toss the sausage and vegetables together on the sheet pan with olive oil, salt, and pepper.
5. Spread everything into a single layer so it roasts instead of steams.
6. Roast for 22–25 minutes, stirring halfway through, until the sausage is browned and the vegetables are tender.
7. Season with a pinch of italian seasoning before serving.`,
    components: [
      {
        role: "protein-main",
        label: "Roasted sausage",
        sortOrder: 0,
        ingredients: [{ catalogName: "italian sausage", quantity: "1.5 lb" }],
      },
      {
        role: "vegetable",
        label: "Roasted vegetables",
        sortOrder: 1,
        ingredients: [
          { catalogName: "bell pepper", quantity: "2" },
          { catalogName: "zucchini", quantity: "2" },
          { catalogName: "onion", quantity: "1" },
          { catalogName: "olive oil", quantity: "3 tbsp" },
          { catalogName: "italian seasoning", quantity: "1 tsp" },
          { catalogName: "salt", quantity: "0.5 tsp" },
          { catalogName: "black pepper", quantity: "0.25 tsp" },
        ],
      },
    ],
  },
  {
    name: "Chicken Tikka Masala",
    description: "Tender marinated chicken simmered in a spiced tomato-cream sauce, served over rice.",
    servings: 4,
    prepMinutes: 20,
    cookMinutes: 30,
    complexity: 3,
    kidFriendly: false,
    cuisine: "indian",
    foodGroups: ["protein", "dairy", "grain", "vegetable"],
    tags: ["curry", "make-ahead-friendly"],
    instructions: `1. Cut chicken breast into bite-sized pieces and marinate in yogurt, garam masala, and curry powder for at least 20 minutes.
2. Heat olive oil in a large pan over medium-high heat and sear the marinated chicken until browned, about 6 minutes; set aside.
3. In the same pan, sauté diced onion, garlic, and ginger until softened and fragrant.
4. Stir in crushed tomatoes and tomato paste and simmer 10 minutes to deepen the flavor.
5. Reduce heat to low and stir in heavy cream, then return the chicken to the pan.
6. Simmer 10–12 minutes until the chicken is fully cooked and the sauce has thickened.
7. Cook jasmine rice according to package directions while the sauce simmers.
8. Serve the tikka masala over rice, garnished with fresh cilantro.`,
    components: [
      {
        role: "protein-main",
        label: "Marinated chicken",
        sortOrder: 0,
        ingredients: [
          { catalogName: "chicken breast", quantity: "1.5 lb" },
          { catalogName: "yogurt", quantity: "0.5 cup" },
          { catalogName: "garam masala", quantity: "1 tbsp" },
          { catalogName: "curry powder", quantity: "1 tsp" },
        ],
      },
      {
        role: "sauce-glaze",
        label: "Tomato-cream sauce",
        sortOrder: 1,
        ingredients: [
          { catalogName: "onion", quantity: "1" },
          { catalogName: "garlic", quantity: "3 cloves" },
          { catalogName: "ginger", quantity: "1 tbsp" },
          { catalogName: "crushed tomatoes", quantity: "1 can" },
          { catalogName: "tomato paste", quantity: "2 tbsp" },
          { catalogName: "heavy cream", quantity: "0.5 cup" },
          { catalogName: "olive oil", quantity: "2 tbsp" },
        ],
      },
      {
        role: "grain-base",
        label: "Steamed rice",
        sortOrder: 2,
        ingredients: [{ catalogName: "jasmine rice", quantity: "2 cups" }],
      },
      {
        role: "topping",
        label: "Garnish",
        swappable: true,
        sortOrder: 3,
        ingredients: [{ catalogName: "cilantro", quantity: "2 tbsp", optional: true }],
      },
    ],
  },
  {
    name: "Beef and Broccoli Stir Fry",
    description: "Thin-sliced flank steak and crisp broccoli in a glossy garlic-soy sauce.",
    servings: 4,
    prepMinutes: 15,
    cookMinutes: 15,
    complexity: 3,
    kidFriendly: true,
    cuisine: "chinese",
    foodGroups: ["protein", "vegetable", "grain"],
    tags: ["stir-fry", "weeknight"],
    instructions: `1. Slice flank steak thinly against the grain and toss with cornstarch and a splash of soy sauce.
2. Cook jasmine rice according to package directions.
3. Heat sesame oil in a wok or large skillet over high heat and sear the beef in batches until browned, about 2 minutes per batch; set aside.
4. Add garlic and ginger to the pan and stir-fry 30 seconds until fragrant.
5. Add broccoli and carrots and stir-fry 3–4 minutes until crisp-tender.
6. Whisk together soy sauce, oyster sauce, and a little water, then pour into the pan.
7. Return the beef to the pan and toss everything together until coated and heated through.
8. Serve hot over the steamed rice.`,
    components: [
      {
        role: "protein-main",
        label: "Seared beef",
        sortOrder: 0,
        ingredients: [
          { catalogName: "flank steak", quantity: "1.25 lb" },
          { catalogName: "cornstarch", quantity: "1 tbsp" },
          { catalogName: "soy sauce", quantity: "1 tbsp" },
        ],
      },
      {
        role: "vegetable",
        label: "Stir-fried vegetables",
        sortOrder: 1,
        ingredients: [
          { catalogName: "broccoli", quantity: "1 lb" },
          { catalogName: "carrots", quantity: "2" },
          { catalogName: "garlic", quantity: "3 cloves" },
          { catalogName: "ginger", quantity: "1 tbsp" },
          { catalogName: "sesame oil", quantity: "2 tbsp" },
        ],
      },
      {
        role: "sauce-glaze",
        label: "Garlic-soy sauce",
        sortOrder: 2,
        ingredients: [
          { catalogName: "soy sauce", quantity: "3 tbsp" },
          { catalogName: "oyster sauce", quantity: "2 tbsp" },
        ],
      },
      {
        role: "grain-base",
        label: "Steamed rice",
        sortOrder: 3,
        ingredients: [{ catalogName: "jasmine rice", quantity: "2 cups" }],
      },
    ],
  },
  {
    name: "Shrimp Tacos",
    description: "Chili-lime shrimp piled into warm corn tortillas with avocado and cabbage slaw.",
    servings: 4,
    prepMinutes: 15,
    cookMinutes: 10,
    complexity: 3,
    kidFriendly: false,
    cuisine: "mexican",
    foodGroups: ["protein", "vegetable", "grain", "fruit", "fat"],
    tags: ["tacos", "quick", "seafood"],
    instructions: `1. Toss the shrimp with chili powder, cumin, garlic powder, and a squeeze of lime juice.
2. Heat olive oil in a skillet over medium-high heat and cook the shrimp 2–3 minutes per side until pink and opaque.
3. While the shrimp cooks, thinly shred the cabbage and toss with lime juice and a pinch of salt to make a quick slaw.
4. Warm the corn tortillas in a dry skillet or directly over a gas flame until pliable.
5. Slice the avocado.
6. Assemble tacos with shrimp, cabbage slaw, avocado slices, and a scatter of fresh cilantro.
7. Serve with extra lime wedges on the side.`,
    components: [
      {
        role: "protein-main",
        label: "Chili-lime shrimp",
        sortOrder: 0,
        ingredients: [
          { catalogName: "shrimp", quantity: "1.5 lb" },
          { catalogName: "chili powder", quantity: "1 tsp" },
          { catalogName: "cumin", quantity: "1 tsp" },
          { catalogName: "garlic powder", quantity: "0.5 tsp" },
          { catalogName: "olive oil", quantity: "2 tbsp" },
          { catalogName: "lime", quantity: "2" },
        ],
      },
      {
        role: "topping",
        label: "Cabbage slaw",
        sortOrder: 1,
        ingredients: [
          { catalogName: "cabbage", quantity: "2 cups" },
          { catalogName: "cilantro", quantity: "2 tbsp" },
        ],
      },
      {
        role: "grain-base",
        label: "Corn tortillas",
        sortOrder: 2,
        ingredients: [{ catalogName: "corn tortillas", quantity: "8" }],
      },
      {
        role: "topping",
        label: "Avocado",
        swappable: true,
        sortOrder: 3,
        ingredients: [{ catalogName: "avocado", quantity: "1" }],
      },
    ],
  },
  {
    name: "Korean Beef Bulgogi Bowls",
    description: "Sweet and savory marinated ground beef served over rice with quick-pickled vegetables.",
    servings: 4,
    prepMinutes: 15,
    cookMinutes: 15,
    complexity: 3,
    kidFriendly: true,
    cuisine: "korean",
    foodGroups: ["protein", "vegetable", "grain"],
    tags: ["bowl", "weeknight"],
    instructions: `1. Cook jasmine rice according to package directions.
2. In a bowl, mix ground beef with soy sauce, honey, garlic powder, sesame oil, and a spoonful of gochujang.
3. Heat a large skillet over medium-high heat and cook the beef mixture, breaking it up with a spatula, until browned and cooked through, about 8 minutes.
4. Thinly slice carrots and cucumber and toss with rice vinegar and a pinch of salt for a quick pickle.
5. Stir sesame seeds into the cooked beef for the last minute of cooking.
6. Divide rice between bowls and top with the bulgogi beef.
7. Add the quick-pickled vegetables and sliced green onion on top before serving.`,
    components: [
      {
        role: "protein-main",
        label: "Bulgogi beef",
        sortOrder: 0,
        ingredients: [
          { catalogName: "ground beef", quantity: "1.5 lb" },
          { catalogName: "soy sauce", quantity: "3 tbsp" },
          { catalogName: "honey", quantity: "2 tbsp" },
          { catalogName: "garlic powder", quantity: "1 tsp" },
          { catalogName: "sesame oil", quantity: "1 tbsp" },
          { catalogName: "gochujang", quantity: "1 tbsp" },
          { catalogName: "sesame seeds", quantity: "1 tbsp" },
        ],
      },
      {
        role: "grain-base",
        label: "Steamed rice",
        sortOrder: 1,
        ingredients: [{ catalogName: "jasmine rice", quantity: "2 cups" }],
      },
      {
        role: "vegetable",
        label: "Quick pickled vegetables",
        sortOrder: 2,
        ingredients: [
          { catalogName: "carrots", quantity: "2" },
          { catalogName: "cucumber", quantity: "1" },
          { catalogName: "rice vinegar", quantity: "2 tbsp" },
        ],
      },
      {
        role: "topping",
        label: "Garnish",
        swappable: true,
        sortOrder: 3,
        ingredients: [{ catalogName: "green onion", quantity: "2", optional: true }],
      },
    ],
  },
  {
    name: "Salmon with Roasted Vegetables",
    description: "Oven-roasted salmon fillets alongside asparagus and lemon, finished with good olive oil.",
    servings: 4,
    prepMinutes: 10,
    cookMinutes: 18,
    complexity: 3,
    kidFriendly: false,
    cuisine: "mediterranean",
    foodGroups: ["protein", "vegetable", "fat"],
    tags: ["healthy", "one-pan", "seafood"],
    instructions: `1. Preheat the oven to 400°F (200°C) and line a sheet pan with foil.
2. Trim the woody ends off the asparagus and arrange it on one side of the pan.
3. Place the salmon fillets on the other side of the pan, skin-side down.
4. Drizzle everything with olive oil and season with salt and black pepper.
5. Slice a lemon and lay slices over the salmon.
6. Roast for 15–18 minutes, until the salmon flakes easily with a fork and the asparagus is tender.
7. Squeeze a little extra fresh lemon juice over everything just before serving.`,
    components: [
      {
        role: "protein-main",
        label: "Roasted salmon",
        sortOrder: 0,
        ingredients: [
          { catalogName: "salmon", quantity: "4 fillets" },
          { catalogName: "lemon", quantity: "1" },
          { catalogName: "olive oil", quantity: "3 tbsp" },
          { catalogName: "salt", quantity: "0.5 tsp" },
          { catalogName: "black pepper", quantity: "0.25 tsp" },
        ],
      },
      {
        role: "vegetable",
        label: "Roasted asparagus",
        sortOrder: 1,
        ingredients: [{ catalogName: "asparagus", quantity: "1 bunch" }],
      },
    ],
  },
  {
    name: "Chicken Parmesan",
    description: "Breaded chicken cutlets baked with marinara and melted mozzarella, served over spaghetti.",
    servings: 4,
    prepMinutes: 20,
    cookMinutes: 25,
    complexity: 4,
    kidFriendly: true,
    cuisine: "italian",
    foodGroups: ["protein", "dairy", "grain"],
    tags: ["comfort-food", "family-favorite"],
    instructions: `1. Preheat the oven to 425°F (220°C).
2. Slice chicken breasts in half horizontally to create thin cutlets.
3. Set up a breading station: flour in one bowl, beaten eggs in a second, and panko bread crumbs mixed with parmesan cheese and italian seasoning in a third.
4. Dredge each cutlet in flour, then egg, then the panko mixture, pressing to coat well.
5. Heat olive oil in a large oven-safe skillet and pan-fry the cutlets 2–3 minutes per side until golden.
6. Spoon pasta sauce over each cutlet and top with mozzarella cheese.
7. Transfer the skillet to the oven and bake 10–12 minutes until the cheese is melted and bubbly and the chicken is cooked through.
8. Meanwhile, cook spaghetti according to package directions and serve the chicken over it.`,
    components: [
      {
        role: "protein-main",
        label: "Breaded chicken cutlets",
        sortOrder: 0,
        ingredients: [
          { catalogName: "chicken breast", quantity: "2 lb" },
          { catalogName: "all-purpose flour", quantity: "0.5 cup" },
          { catalogName: "eggs", quantity: "2" },
          { catalogName: "panko bread crumbs", quantity: "1.5 cups" },
          { catalogName: "parmesan cheese", quantity: "0.5 cup" },
          { catalogName: "italian seasoning", quantity: "1 tsp" },
          { catalogName: "olive oil", quantity: "3 tbsp" },
        ],
      },
      {
        role: "topping",
        label: "Sauce and cheese",
        sortOrder: 1,
        ingredients: [
          { catalogName: "pasta sauce", quantity: "2 cups" },
          { catalogName: "mozzarella cheese", quantity: "1.5 cups" },
        ],
      },
      {
        role: "grain-base",
        label: "Spaghetti",
        sortOrder: 2,
        ingredients: [{ catalogName: "spaghetti", quantity: "1 lb" }],
      },
    ],
  },
  {
    name: "Pad Thai",
    description: "Stir-fried rice noodles with shrimp, egg, bean sprouts, and a tangy tamarind-style sauce.",
    servings: 4,
    prepMinutes: 20,
    cookMinutes: 15,
    complexity: 4,
    kidFriendly: false,
    cuisine: "thai",
    foodGroups: ["protein", "grain", "vegetable", "fat"],
    tags: ["noodles", "seafood"],
    instructions: `1. Soak rice noodles in warm water according to package directions until pliable, then drain.
2. Whisk together soy sauce, fish sauce, and honey to make the sauce.
3. Heat sesame oil in a wok over high heat and cook the shrimp until pink, about 2–3 minutes; set aside.
4. Push ingredients aside, crack the eggs into the wok, and scramble until just set.
5. Add the drained noodles and sauce to the wok and toss everything together for 2 minutes.
6. Return the shrimp to the wok along with bean sprouts and toss until heated through.
7. Divide between plates and top with crushed peanuts and a squeeze of lime.
8. Garnish with sliced green onion before serving.`,
    components: [
      {
        role: "protein-main",
        label: "Shrimp and egg",
        sortOrder: 0,
        ingredients: [
          { catalogName: "shrimp", quantity: "1 lb" },
          { catalogName: "eggs", quantity: "2" },
        ],
      },
      {
        role: "grain-base",
        label: "Rice noodles",
        sortOrder: 1,
        ingredients: [{ catalogName: "rice noodles", quantity: "8 oz" }],
      },
      {
        role: "sauce-glaze",
        label: "Pad thai sauce",
        sortOrder: 2,
        ingredients: [
          { catalogName: "soy sauce", quantity: "3 tbsp" },
          { catalogName: "fish sauce", quantity: "2 tbsp" },
          { catalogName: "honey", quantity: "2 tbsp" },
          { catalogName: "sesame oil", quantity: "1 tbsp" },
        ],
      },
      {
        role: "topping",
        label: "Bean sprouts and peanuts",
        sortOrder: 3,
        ingredients: [
          { catalogName: "bean sprouts", quantity: "1.5 cups" },
          { catalogName: "peanuts", quantity: "0.25 cup" },
          { catalogName: "lime", quantity: "1" },
          { catalogName: "green onion", quantity: "2", optional: true },
        ],
      },
    ],
  },
  {
    name: "Lasagna",
    description: "Layers of noodles, seasoned ground beef, ricotta, and mozzarella baked until bubbly.",
    servings: 6,
    prepMinutes: 30,
    cookMinutes: 45,
    complexity: 4,
    kidFriendly: true,
    cuisine: "italian",
    foodGroups: ["protein", "dairy", "grain", "vegetable"],
    tags: ["baked", "make-ahead-friendly", "family-favorite"],
    instructions: `1. Preheat the oven to 375°F (190°C).
2. Cook lasagna noodles according to package directions and drain.
3. Brown the ground beef in a large skillet with diced onion and garlic, then stir in pasta sauce and crushed tomatoes; simmer 10 minutes.
4. In a bowl, mix ricotta cheese with one egg and a pinch of italian seasoning.
5. Spread a thin layer of meat sauce in the bottom of a baking dish, then layer noodles, ricotta mixture, more meat sauce, and mozzarella cheese.
6. Repeat the layers, finishing with a generous layer of mozzarella and parmesan on top.
7. Cover with foil and bake 30 minutes, then uncover and bake 15 more minutes until golden and bubbly.
8. Let rest 10 minutes before slicing and serving.`,
    components: [
      {
        role: "protein-main",
        label: "Meat sauce",
        sortOrder: 0,
        ingredients: [
          { catalogName: "ground beef", quantity: "1.5 lb" },
          { catalogName: "onion", quantity: "1" },
          { catalogName: "garlic", quantity: "2 cloves" },
          { catalogName: "pasta sauce", quantity: "3 cups" },
          { catalogName: "crushed tomatoes", quantity: "1 can" },
        ],
      },
      {
        role: "grain-base",
        label: "Lasagna noodles",
        sortOrder: 1,
        ingredients: [{ catalogName: "lasagna noodles", quantity: "1 box" }],
      },
      {
        role: "topping",
        label: "Cheese layers",
        sortOrder: 2,
        ingredients: [
          { catalogName: "ricotta cheese", quantity: "2 cups" },
          { catalogName: "eggs", quantity: "1" },
          { catalogName: "mozzarella cheese", quantity: "3 cups" },
          { catalogName: "parmesan cheese", quantity: "0.5 cup" },
          { catalogName: "italian seasoning", quantity: "1 tsp" },
        ],
      },
    ],
  },
  {
    name: "Beef Bourguignon",
    description: "Slow-braised beef in a rich broth with mushrooms, carrots, and bacon — a weekend project worth the wait.",
    servings: 6,
    prepMinutes: 25,
    cookMinutes: 120,
    complexity: 5,
    kidFriendly: false,
    cuisine: "french",
    foodGroups: ["protein", "vegetable", "fat"],
    tags: ["braise", "weekend-project", "make-ahead-friendly"],
    instructions: `1. Cut sirloin steak into large chunks and pat dry.
2. In a Dutch oven, cook diced bacon over medium heat until crisp; remove and set aside, leaving the fat in the pot.
3. Sear the beef in batches in the bacon fat until deeply browned on all sides; set aside with the bacon.
4. Add diced onion and carrots to the pot and sauté until softened, about 8 minutes.
5. Stir in tomato paste and all-purpose flour and cook 1 minute, then whisk in beef broth, scraping up any browned bits.
6. Return the beef and bacon to the pot along with bay leaves and thyme, cover, and simmer on low for 90 minutes until the beef is fork-tender.
7. In the last 20 minutes, stir in quartered mushrooms and a knob of butter, and continue simmering uncovered to thicken the sauce.
8. Remove the bay leaves, season to taste with salt and black pepper, and serve hot in bowls.`,
    components: [
      {
        role: "protein-main",
        label: "Braised beef and bacon",
        sortOrder: 0,
        ingredients: [
          { catalogName: "sirloin steak", quantity: "2.5 lb" },
          { catalogName: "bacon", quantity: "6 oz" },
        ],
      },
      {
        role: "vegetable",
        label: "Braising vegetables",
        sortOrder: 1,
        ingredients: [
          { catalogName: "onion", quantity: "2" },
          { catalogName: "carrots", quantity: "3" },
          { catalogName: "mushrooms", quantity: "1 lb" },
        ],
      },
      {
        role: "sauce-glaze",
        label: "Braising liquid",
        sortOrder: 2,
        ingredients: [
          { catalogName: "beef broth", quantity: "3 cups" },
          { catalogName: "tomato paste", quantity: "2 tbsp" },
          { catalogName: "all-purpose flour", quantity: "2 tbsp" },
          { catalogName: "butter", quantity: "2 tbsp" },
          { catalogName: "bay leaves", quantity: "2" },
          { catalogName: "thyme", quantity: "1 tsp" },
        ],
      },
    ],
  },
  {
    name: "Homemade Ramen",
    description: "Rich soy-ginger broth with tender pork, ramen noodles, soft-boiled egg, and spinach.",
    servings: 4,
    prepMinutes: 25,
    cookMinutes: 60,
    complexity: 5,
    kidFriendly: false,
    cuisine: "japanese",
    foodGroups: ["protein", "vegetable", "grain", "fat"],
    tags: ["soup", "weekend-project"],
    instructions: `1. Slice pork tenderloin and sear in a large pot with sesame oil until browned on all sides.
2. Add garlic, ginger, and sliced mushrooms to the pot and cook 2 minutes until fragrant.
3. Pour in chicken broth and soy sauce, bring to a boil, then reduce heat and simmer uncovered for 45 minutes to concentrate the flavor.
4. Meanwhile, soft-boil the eggs: simmer 6–7 minutes, then transfer to an ice bath, peel, and halve.
5. Cook ramen noodles separately according to package directions and drain.
6. Wilt the spinach directly in the hot broth during the last 2 minutes of simmering.
7. Divide noodles between bowls and ladle the hot broth, pork, and vegetables over top.
8. Top each bowl with a soft-boiled egg half, sliced green onion, and a sheet of torn nori.`,
    components: [
      {
        role: "protein-main",
        label: "Soy-ginger pork broth",
        sortOrder: 0,
        ingredients: [
          { catalogName: "pork tenderloin", quantity: "1 lb" },
          { catalogName: "chicken broth", quantity: "6 cups" },
          { catalogName: "soy sauce", quantity: "0.25 cup" },
          { catalogName: "garlic", quantity: "3 cloves" },
          { catalogName: "ginger", quantity: "2 tbsp" },
          { catalogName: "sesame oil", quantity: "1 tbsp" },
        ],
      },
      {
        role: "grain-base",
        label: "Ramen noodles",
        sortOrder: 1,
        ingredients: [{ catalogName: "ramen noodles", quantity: "4 portions" }],
      },
      {
        role: "vegetable",
        label: "Broth vegetables",
        sortOrder: 2,
        ingredients: [
          { catalogName: "mushrooms", quantity: "1 cup" },
          { catalogName: "spinach", quantity: "2 cups" },
        ],
      },
      {
        role: "topping",
        label: "Toppings",
        swappable: true,
        sortOrder: 3,
        ingredients: [
          { catalogName: "eggs", quantity: "4" },
          { catalogName: "green onion", quantity: "2", optional: true },
          { catalogName: "seaweed sheets (nori)", quantity: "2", optional: true },
        ],
      },
    ],
  },
  {
    name: "Greek Salad with Grilled Chicken",
    description: "Juicy grilled chicken over a crisp salad of cucumber, tomato, feta, and kalamata olives.",
    servings: 4,
    prepMinutes: 15,
    cookMinutes: 12,
    complexity: 3,
    kidFriendly: false,
    cuisine: "greek",
    foodGroups: ["protein", "vegetable", "dairy", "fruit", "fat"],
    tags: ["salad", "healthy", "quick"],
    instructions: `1. Season chicken breast with salt, black pepper, and oregano.
2. Heat olive oil in a grill pan over medium-high heat and cook the chicken 5–6 minutes per side until cooked through.
3. Let the chicken rest 5 minutes, then slice.
4. Chop cucumber, cherry tomatoes, and red onion, and combine in a large bowl with romaine lettuce.
5. Add crumbled feta cheese and kalamata olives to the bowl.
6. Whisk together olive oil, lemon juice, and oregano for the dressing.
7. Toss the salad with the dressing and top with the sliced grilled chicken before serving.`,
    components: [
      {
        role: "protein-main",
        label: "Grilled chicken",
        sortOrder: 0,
        ingredients: [
          { catalogName: "chicken breast", quantity: "1.25 lb" },
          { catalogName: "oregano", quantity: "1 tsp" },
          { catalogName: "olive oil", quantity: "2 tbsp" },
        ],
      },
      {
        role: "vegetable",
        label: "Greek salad",
        sortOrder: 1,
        ingredients: [
          { catalogName: "cucumber", quantity: "1" },
          { catalogName: "cherry tomatoes", quantity: "1.5 cups" },
          { catalogName: "red onion", quantity: "0.5" },
          { catalogName: "romaine lettuce", quantity: "1 head" },
          { catalogName: "feta cheese", quantity: "0.75 cup" },
          { catalogName: "kalamata olives", quantity: "0.5 cup" },
        ],
      },
      {
        role: "sauce-glaze",
        label: "Lemon-oregano dressing",
        swappable: true,
        sortOrder: 2,
        ingredients: [
          { catalogName: "olive oil", quantity: "3 tbsp" },
          { catalogName: "lemon", quantity: "1" },
          { catalogName: "oregano", quantity: "0.5 tsp" },
        ],
      },
    ],
  },
];

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Adds recipes with their parts and ingredients. Their ingredients have to be in the catalog (`seedCatalog`). */
export function insertSeedRecipes(tx: Tx, toAdd: SeedRecipe[], createdByMemberId: string | null = null) {
  if (toAdd.length === 0) return;
  const catalog = new Map(
    tx
      .select({ id: ingredientCatalog.id, name: ingredientCatalog.nameNormalized })
      .from(ingredientCatalog)
      .all()
      .map((row) => [row.name, row.id]),
  );
  for (const recipe of toAdd) {
    const recipeId = randomUUID();
    tx.insert(recipes)
      .values({
        id: recipeId,
        name: recipe.name,
        description: recipe.description,
        instructions: recipe.instructions,
        servings: recipe.servings,
        prepMinutes: recipe.prepMinutes,
        cookMinutes: recipe.cookMinutes,
        complexity: recipe.complexity,
        kidFriendly: recipe.kidFriendly ? 1 : 0,
        cuisine: recipe.cuisine,
        foodGroups: JSON.stringify(recipe.foodGroups),
        tags: JSON.stringify(recipe.tags),
        source: "user",
        createdByMemberId,
      })
      .run();
    for (const component of recipe.components) {
      const componentId = randomUUID();
      tx.insert(recipeComponents)
        .values({
          id: componentId,
          recipeId,
          role: component.role,
          label: component.label,
          swappable: component.swappable ? 1 : 0,
          sortOrder: component.sortOrder,
        })
        .run();
      tx.insert(ingredients)
        .values(
          component.ingredients.map((ingredient) => {
            const catalogId = catalog.get(ingredient.catalogName);
            if (!catalogId) throw new Error(`Catalog item not found for seed recipe: "${ingredient.catalogName}"`);
            return {
              id: randomUUID(),
              recipeId,
              catalogId,
              componentId,
              quantity: ingredient.quantity,
              optional: ingredient.optional ? 1 : 0,
            };
          }),
        )
        .run();
    }
  }
}

/** For the demo and development. A real home picks recipe packs instead, in setup or on the Recipes page. */
export async function seedRecipes() {
  const existing = await db.select({ id: recipes.id }).from(recipes).limit(1);
  if (existing.length === 0) {
    db.transaction((tx) => insertSeedRecipes(tx, RECIPES));
    console.log(`Seeded ${RECIPES.length} recipes.`);
  } else {
    console.log("Recipes already seeded, skipping.");
  }
  await seedSettings();
}

export async function seedSettings() {
  const existingSettings = await db.select().from(settings).limit(1);
  if (existingSettings.length === 0) {
    await db.insert(settings).values(DEFAULT_SETTINGS);
    console.log(`Seeded ${DEFAULT_SETTINGS.length} default settings.`);
  } else {
    console.log("Settings already seeded, skipping.");
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  seedRecipes().then(() => process.exit(0));
}
