import { describe, it, expect } from "vitest";
import {
  decodeHtmlEntities,
  parseIngredientLine,
  parseIsoDurationMinutes,
  parseRecipeFromHtml,
  parseServings,
} from "./json-ld-parser";

describe("decodeHtmlEntities", () => {
  it("decodes named, decimal, and hex entities", () => {
    expect(decodeHtmlEntities("Mac &amp; Cheese &#39;n&#x2019; Herbs &frac12; cup")).toBe(
      "Mac & Cheese 'n\u2019 Herbs 1/2 cup",
    );
  });

  it("does not resolve Object.prototype properties as HTML entities", () => {
    expect(decodeHtmlEntities("Mac &constructor; Cheese &toString; &__proto__;")).toBe(
      "Mac &constructor; Cheese &toString; &__proto__;",
    );
  });
});

describe("parseIsoDurationMinutes", () => {
  it.each([
    ["PT30M", 30],
    ["PT1H", 60],
    ["PT1H30M", 90],
    ["P1DT2H15M", 1575],
    ["pt45m", 45],
    ["PT90S", 2],
    ["", null],
    ["PT", null],
    ["30 minutes", null],
    [30, null],
  ])("parses %s -> %s", (input, expected) => {
    expect(parseIsoDurationMinutes(input)).toBe(expected);
  });
});

describe("parseServings", () => {
  it.each([
    [6, 6],
    ["4 servings", 4],
    ["Serves 6-8", 6],
    [["Makes 12 muffins", "12"], 12],
    ["unknown", 4],
    [null, 4],
  ])("parses %s -> %s", (input, expected) => {
    expect(parseServings(input)).toBe(expected);
  });
});

describe("parseIngredientLine", () => {
  it("splits leading numeric and unit quantities", () => {
    expect(parseIngredientLine("2 cups all-purpose flour")).toEqual({
      raw: "2 cups all-purpose flour",
      quantity: "2 cups",
      name: "all-purpose flour",
    });
    expect(parseIngredientLine("1/2 tsp kosher salt")).toEqual({
      raw: "1/2 tsp kosher salt",
      quantity: "1/2 tsp",
      name: "kosher salt",
    });
    expect(parseIngredientLine("1 1/2 lbs chicken thighs")).toEqual({
      raw: "1 1/2 lbs chicken thighs",
      quantity: "1 1/2 lbs",
      name: "chicken thighs",
    });
    expect(parseIngredientLine("½ tbsp olive oil")).toEqual({
      raw: "½ tbsp olive oil",
      quantity: "½ tbsp",
      name: "olive oil",
    });
    expect(parseIngredientLine("3 cloves garlic, minced")).toEqual({
      raw: "3 cloves garlic, minced",
      quantity: "3 cloves",
      name: "garlic, minced",
    });
    expect(parseIngredientLine("Salt and pepper to taste")).toEqual({
      raw: "Salt and pepper to taste",
      quantity: null,
      name: "Salt and pepper to taste",
    });
    expect(parseIngredientLine("1 tomato, diced")).toEqual({
      raw: "1 tomato, diced",
      quantity: "1",
      name: "tomato, diced",
    });
    expect(parseIngredientLine("2 to 3 cups broth")).toEqual({
      raw: "2 to 3 cups broth",
      quantity: "2 to 3 cups",
      name: "broth",
    });
  });
});

describe("parseRecipeFromHtml", () => {
  it("extracts a Recipe inside @graph with HowToSection and HowToStep", () => {
    const html = `
      <html>
        <head>
          <script type="application/ld+json">{ invalid json here </script>
          <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@graph": [
                { "@type": "WebSite", "name": "Example Food" },
                {
                  "@type": "Recipe",
                  "name": "Weeknight Tomato &amp; Basil Pasta",
                  "description": "<p>Simple &amp; bright pasta for busy nights.</p>",
                  "prepTime": "PT15M",
                  "cookTime": "PT1H10M",
                  "recipeYield": ["4 servings", "4"],
                  "recipeCuisine": "Italian",
                  "recipeCategory": ["Dinner", "Grain"],
                  "keywords": "pasta, weeknight, tomato, pasta",
                  "image": [{ "@type": "ImageObject", "url": "https://images.example/pasta.jpg" }],
                  "recipeIngredient": [
                    "1 lb spaghetti",
                    "2 cloves garlic, minced",
                    "Fresh basil leaves"
                  ],
                  "recipeInstructions": [
                    {
                      "@type": "HowToSection",
                      "name": "Sauce",
                      "itemListElement": [
                        { "@type": "HowToStep", "text": "Saut&#233; garlic in olive oil." },
                        { "@type": "HowToStep", "text": "Simmer tomatoes for 15 min." }
                      ]
                    },
                    { "@type": "HowToStep", "text": "Toss with pasta and serve." }
                  ]
                }
              ]
            }
          </script>
        </head>
      </html>
    `;

    expect(parseRecipeFromHtml(html)).toEqual({
      name: "Weeknight Tomato & Basil Pasta",
      description: "Simple & bright pasta for busy nights.",
      instructions:
        "## Sauce\n1. Sauté garlic in olive oil.\n2. Simmer tomatoes for 15 min.\n3. Toss with pasta and serve.",
      servings: 4,
      prepMinutes: 15,
      cookMinutes: 70,
      cuisine: "italian",
      foodGroups: ["grain"],
      tags: ["pasta", "weeknight", "tomato"],
      imageUrl: "https://images.example/pasta.jpg",
      ingredients: [
        { raw: "1 lb spaghetti", quantity: "1 lb", name: "spaghetti" },
        { raw: "2 cloves garlic, minced", quantity: "2 cloves", name: "garlic, minced" },
        { raw: "Fresh basil leaves", quantity: null, name: "Fresh basil leaves" },
      ],
    });
  });

  it("supports top-level array, array @type, totalTime fallback, and rejects non-http images", () => {
    const html = `
      <script type='application/ld+json'>
        [
          {
            "@type": ["NewsArticle", "https://schema.org/Recipe"],
            "name": "Quick Tacos",
            "totalTime": "PT25M",
            "recipeYield": "6",
            "image": ["javascript:alert(1)", "data:image/png;base64,abc"],
            "recipeIngredient": ["6 tortillas"],
            "recipeInstructions": "Warm tortillas.<br>Fill and serve."
          }
        ]
      </script>
    `;

    const result = parseRecipeFromHtml(html);
    expect(result).toEqual({
      name: "Quick Tacos",
      description: null,
      instructions: "1. Warm tortillas.\n2. Fill and serve.",
      servings: 6,
      prepMinutes: null,
      cookMinutes: 25,
      cuisine: null,
      foodGroups: [],
      tags: [],
      imageUrl: null,
      ingredients: [{ raw: "6 tortillas", quantity: "6", name: "tortillas" }],
    });
  });

  it("returns null when no Recipe JSON-LD is present or name is missing", () => {
    expect(parseRecipeFromHtml("<html><body><p>Just a blog post</p></body></html>")).toBeNull();
    expect(
      parseRecipeFromHtml(
        '<script type="application/ld+json">{"@type":"Article","name":"Not a recipe"}</script>',
      ),
    ).toBeNull();
    expect(
      parseRecipeFromHtml('<script type="application/ld+json">{"@type":"Recipe","name":""}</script>'),
    ).toBeNull();
  });

  it("strips HTML comment and CDATA wrappers around JSON-LD payloads", () => {
    const html = `
      <script type="application/ld+json">
        <!-- {"@type":"Recipe","name":"Comment Wrapped"} -->
      </script>
    `;
    expect(parseRecipeFromHtml(html)?.name).toBe("Comment Wrapped");

    const cdataHtml = `
      <script type="application/ld+json">
        <![CDATA[ {"@type":"Recipe","name":"CDATA Wrapped"} ]]>
      </script>
    `;
    expect(parseRecipeFromHtml(cdataHtml)?.name).toBe("CDATA Wrapped");
  });

  it("caps parsed recipeIngredient entries at 100", () => {
    const many = Array.from({ length: 150 }, (_, i) => `1 tsp spice ${i}`);
    const html = `<script type="application/ld+json">${JSON.stringify({
      "@type": "Recipe",
      name: "Many Ingredients",
      recipeIngredient: many,
    })}</script>`;
    expect(parseRecipeFromHtml(html)?.ingredients).toHaveLength(100);
  });

  it("handles 100 KB of unclosed script and angle-bracket input in linear time", () => {
    const evilScripts = '<script type="application/ld+json">'.repeat(3000);
    const evilTags = "<".repeat(100_000);
    const start = Date.now();
    expect(parseRecipeFromHtml(evilScripts)).toBeNull();
    const withEvilDescription = `<script type="application/ld+json">${JSON.stringify({
      "@type": "Recipe",
      name: "Safe",
      description: evilTags,
    })}</script>`;
    expect(parseRecipeFromHtml(withEvilDescription)?.name).toBe("Safe");
    expect(Date.now() - start).toBeLessThan(100);
  });

  it("handles a page near the size limit full of unfinished closing script tags", () => {
    const evil = `<script type="application/ld+json">${"</script".repeat(220_000)}>`;
    const start = Date.now();
    expect(parseRecipeFromHtml(evil)).toBeNull();
    // Took over 9 seconds when every candidate searched ahead for ">".
    expect(Date.now() - start).toBeLessThan(1000);
  });

  it("accepts whitespace before the end of the closing script tag", () => {
    const html = `<script type="application/ld+json">{"@type":"Recipe","name":"Soup"}</script \n>`;
    expect(parseRecipeFromHtml(html)?.name).toBe("Soup");
  });

  it("finds the recipe after characters that get longer in lower case", () => {
    const html = `<title>${"\u0130".repeat(5)}</title><script type="application/ld+json">{"@type":"Recipe","name":"Soup"}</script>`;
    expect(parseRecipeFromHtml(html)?.name).toBe("Soup");
  });

  it("reads a very long instruction list without throwing", () => {
    const html = `<script type="application/ld+json">${JSON.stringify({
      "@type": "Recipe",
      name: "Long",
      recipeInstructions: [Array.from({ length: 200_000 }, () => "a")],
    })}</script>`;
    expect(parseRecipeFromHtml(html)?.name).toBe("Long");
  });
});
