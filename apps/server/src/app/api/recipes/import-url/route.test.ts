import { describe, it, expect, vi, beforeEach } from "vitest";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { ingredientCatalog, recipes, users } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { signAccessToken } from "@/lib/auth/jwt";
import * as jsonLdParser from "@/lib/recipes/json-ld-parser";
import * as safeFetch from "@/lib/recipes/safe-fetch";
import { POST } from "./route";

async function createUser(role: string) {
  const id = randomUUID();
  await db.insert(users).values({
    id,
    name: `Import ${role}`,
    username: `recipe-import-${role}-${id.slice(0, 8)}`,
    passwordHash: await hashPassword("pw"),
    role,
  });
  return { id, token: await signAccessToken(id) };
}

function importReq(body: unknown, token?: string) {
  return new NextRequest("http://localhost/api/recipes/import-url", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/recipes/import-url", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 401 without auth", async () => {
    const res = await POST(importReq({ url: "https://example.com/recipe" }));
    expect(res.status).toBe(401);
  });

  it("returns 403 for household_member", async () => {
    const member = await createUser("household_member");
    const res = await POST(importReq({ url: "https://example.com/recipe" }, member.token));
    expect(res.status).toBe(403);
  });

  it.each([
    ["missing url", {}],
    ["empty url", { url: "   " }],
    ["non-http scheme", { url: "file:///etc/passwd" }],
    ["credentialed url", { url: "https://user:pass@example.com/recipe" }],
    ["localhost", { url: "http://localhost/recipe" }],
    ["loopback IP", { url: "http://127.0.0.1/recipe" }],
    ["metadata IP", { url: "http://169.254.169.254/latest/meta-data/" }],
    ["IPv4-mapped IPv6 loopback", { url: "http://[::ffff:127.0.0.1]/recipe" }],
  ])("returns 400 VALIDATION_ERROR for %s", async (_label, body) => {
    const manager = await createUser("family_manager");
    const res = await POST(importReq(body, manager.token));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.data).toBeNull();
    expect(json.error.code).toBe("VALIDATION_ERROR");
  });

  it("extracts JSON-LD recipe draft, matches catalog, sets imageUrl null, and does not save to DB", async () => {
    const manager = await createUser("family_manager");
    const uniqueName = `importgarlic${randomUUID().slice(0, 6)}`;
    const catalogId = randomUUID();
    await db.insert(ingredientCatalog).values({
      id: catalogId,
      name: uniqueName,
      nameNormalized: uniqueName,
      category: "produce",
      isBuiltin: 0,
    });

    const recipeTitle = `Imported Pasta ${randomUUID().slice(0, 8)}`;
    vi.spyOn(safeFetch, "safeFetchHtml").mockResolvedValue({
      finalUrl: "https://recipes.example/imported-pasta",
      contentType: "text/html",
      html: `
        <script type="application/ld+json">
          {
            "@context": "https://schema.org",
            "@type": "Recipe",
            "name": "${recipeTitle}",
            "description": "Quick weeknight dinner",
            "prepTime": "PT10M",
            "cookTime": "PT20M",
            "recipeYield": "4 servings",
            "recipeCuisine": "Italian",
            "image": "https://cdn.example/photo.jpg",
            "recipeIngredient": ["2 cloves ${uniqueName}, minced", "1 pinch mystery spice"],
            "recipeInstructions": [{ "@type": "HowToStep", "text": "Boil water and cook." }]
          }
        </script>
      `,
    });

    const res = await POST(
      importReq({ url: "https://recipes.example/start" }, manager.token),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.error).toBeNull();
    expect(json.data.extractionMethod).toBe("json-ld");
    expect(json.data.recipe).toMatchObject({
      name: recipeTitle,
      description: "Quick weeknight dinner",
      prepMinutes: 10,
      cookMinutes: 20,
      servings: 4,
      cuisine: "italian",
      source: "https://recipes.example/imported-pasta",
      sourceUrl: "https://recipes.example/imported-pasta",
      imageUrl: null,
      instructions: "1. Boil water and cook.",
    });
    expect(json.data.recipe.ingredients).toHaveLength(2);
    expect(json.data.recipe.ingredients[0].catalogMatch).toMatchObject({
      id: catalogId,
      name: uniqueName,
    });
    expect(json.data.recipe.ingredients[1].catalogMatch).toBeNull();

    // Ensure no recipe row was auto-saved
    const saved = await db.select().from(recipes).where(eq(recipes.name, recipeTitle));
    expect(saved).toHaveLength(0);
  });

  it("leaves an ingredient unmatched when the catalog only has a longer name", async () => {
    const manager = await createUser("family_manager");
    const word = `cream${randomUUID().slice(0, 6)}`;
    await db.insert(ingredientCatalog).values({
      id: randomUUID(),
      name: `sour ${word}`,
      nameNormalized: `sour ${word}`,
      category: "dairy",
    });
    vi.spyOn(safeFetch, "safeFetchHtml").mockResolvedValue({
      finalUrl: "https://recipes.example/soup",
      contentType: "text/html",
      html: `<script type="application/ld+json">${JSON.stringify({
        "@type": "Recipe",
        name: "Soup",
        recipeIngredient: [`1 cup ${word}`],
      })}</script>`,
    });

    const res = await POST(importReq({ url: "https://recipes.example/soup" }, manager.token));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.recipe.ingredients[0]).toMatchObject({ raw: `1 cup ${word}`, catalogMatch: null });
  });

  it("matches singular and plural forms of a catalog name", async () => {
    const manager = await createUser("family_manager");
    const id = randomUUID().slice(0, 6);
    for (const name of [`egg${id}xs`, `onion${id}x`, `berry${id}ies`]) {
      await db.insert(ingredientCatalog).values({ id: randomUUID(), name, nameNormalized: name, category: "other" });
    }
    vi.spyOn(safeFetch, "safeFetchHtml").mockResolvedValue({
      finalUrl: "https://recipes.example/plurals",
      contentType: "text/html",
      html: `<script type="application/ld+json">${JSON.stringify({
        "@type": "Recipe",
        name: "Plurals",
        recipeIngredient: [`1 egg${id}x`, `2 onion${id}xs`, `1 berry${id}y`],
      })}</script>`,
    });

    const json = await (await POST(importReq({ url: "https://recipes.example/plurals" }, manager.token))).json();
    expect(json.data.recipe.ingredients.map((i: { catalogMatch: { name: string } | null }) => i.catalogMatch?.name)).toEqual([
      `egg${id}xs`,
      `onion${id}x`,
      `berry${id}ies`,
    ]);
  });

  it("isn't slowed down by an ingredient full of unclosed brackets", async () => {
    const manager = await createUser("family_manager");
    vi.spyOn(safeFetch, "safeFetchHtml").mockResolvedValue({
      finalUrl: "https://recipes.example/brackets",
      contentType: "text/html",
      html: `<script type="application/ld+json">${JSON.stringify({
        "@type": "Recipe",
        name: "Brackets",
        recipeIngredient: ["(".repeat(1_900_000)],
      })}</script>`,
    });

    const start = Date.now();
    const res = await POST(importReq({ url: "https://recipes.example/brackets" }, manager.token));
    expect(res.status).toBe(200);
    expect(Date.now() - start).toBeLessThan(2000);
  });

  it("returns the error envelope when the page can't be parsed", async () => {
    const manager = await createUser("family_manager");
    vi.spyOn(safeFetch, "safeFetchHtml").mockResolvedValue({
      finalUrl: "https://recipes.example/odd",
      contentType: "text/html",
      html: "<html></html>",
    });
    vi.spyOn(jsonLdParser, "parseRecipeFromHtml").mockImplementation(() => {
      throw new RangeError("Maximum call stack size exceeded");
    });

    const res = await POST(importReq({ url: "https://recipes.example/odd" }, manager.token));
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.data).toBeNull();
    expect(json.error.code).toBe("RECIPE_IMPORT_FAILED");
  });

  it("returns 422 when no schema.org Recipe is found", async () => {
    const manager = await createUser("family_manager");
    vi.spyOn(safeFetch, "safeFetchHtml").mockResolvedValue({
      finalUrl: "https://recipes.example/blog",
      contentType: "text/html",
      html: "<html><body><h1>No structured data here</h1></body></html>",
    });

    const res = await POST(importReq({ url: "https://recipes.example/blog" }, manager.token));
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.error.code).toBe("RECIPE_IMPORT_FAILED");
  });

  it.each([
    ["UNSUPPORTED_CONTENT_TYPE", 422],
    ["RESPONSE_TOO_LARGE", 422],
    ["TOO_MANY_REDIRECTS", 422],
    ["UPSTREAM_ERROR", 422],
    ["TIMEOUT", 504],
    ["NETWORK_ERROR", 502],
  ] as const)("maps SafeFetchError %s to HTTP %d", async (code, expectedStatus) => {
    const manager = await createUser("family_manager");
    vi.spyOn(safeFetch, "safeFetchHtml").mockRejectedValue(new safeFetch.SafeFetchError(code));

    const res = await POST(importReq({ url: "https://recipes.example/test" }, manager.token));
    expect(res.status).toBe(expectedStatus);
    const json = await res.json();
    expect(json.error.code).toBe("RECIPE_IMPORT_FAILED");
    expect(typeof json.error.message).toBe("string");
  });
});
