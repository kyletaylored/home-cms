import { describe, it, expect, vi, beforeEach } from "vitest";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { db } from "@/lib/db/client";
import { ingredientCatalog, users } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { signAccessToken } from "@/lib/auth/jwt";
import * as activeProvider from "@/lib/ai/activeProvider";
import * as promptBuilder from "@/lib/ai/prompt-builder";
import { POST } from "./route";

async function createUser(role = "family_manager") {
  const id = randomUUID();
  await db.insert(users).values({
    id,
    name: `AI Gen ${role}`,
    username: `ai-gen-${role}-${id.slice(0, 8)}`,
    passwordHash: await hashPassword("pw"),
    role,
  });
  return { id, token: await signAccessToken(id) };
}

function generateReq(body: unknown, token?: string) {
  return new NextRequest("http://localhost/api/ai/generate", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

function validGeneratedPayload(
  ingredients: Array<{ name: string; quantity: string; category: string; optional: boolean }>,
) {
  return JSON.stringify({
    name: "Test Pasta",
    description: "Simple pasta dinner",
    instructions: "1. Cook pasta.\n2. Combine ingredients.",
    servings: 4,
    prep_minutes: 10,
    cook_minutes: 15,
    complexity: 2,
    kid_friendly: true,
    cuisine: "italian",
    food_groups: ["grain", "dairy"],
    tags: ["weeknight"],
    ingredients,
  });
}

describe("POST /api/ai/generate", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(promptBuilder, "buildRecipePrompt").mockResolvedValue({
      system: "system",
      user: "user",
    });
  });

  it("returns 401 without auth", async () => {
    const res = await POST(generateReq({ prompt: "pasta dinner" }));
    expect(res.status).toBe(401);
  });

  it("returns 400 with a static plain-English error for invalid requests", async () => {
    const user = await createUser();
    const res = await POST(generateReq({ prompt: "" }, user.token));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.data).toBeNull();
    expect(json.error).toEqual({
      code: "VALIDATION_ERROR",
      message: "Invalid recipe generation request",
    });
  });

  it("returns 422 with a static plain-English error when AI output fails schema validation", async () => {
    const user = await createUser();
    const raw = JSON.stringify({ name: "Incomplete recipe" });
    vi.spyOn(activeProvider, "generateWithActiveProvider").mockResolvedValue(raw);

    const res = await POST(generateReq({ prompt: "quick dinner" }, user.token));
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.data).toEqual({ raw });
    expect(json.error).toEqual({
      code: "AI_PARSE_FAILED",
      message: "AI response did not match the expected recipe format",
    });
  });

  it("matches exact catalog names and simple singular/plural variants", async () => {
    const user = await createUser();
    const suffix = randomUUID().slice(0, 6);
    const milkName = `milk${suffix}`;
    const eggName = `egg${suffix}`;
    const milkId = randomUUID();
    const eggId = randomUUID();

    await db.insert(ingredientCatalog).values([
      {
        id: milkId,
        name: milkName,
        nameNormalized: milkName,
        category: "dairy",
        isBuiltin: 0,
      },
      {
        id: eggId,
        name: eggName,
        nameNormalized: eggName,
        category: "protein",
        isBuiltin: 0,
      },
    ]);

    vi.spyOn(activeProvider, "generateWithActiveProvider").mockResolvedValue(
      validGeneratedPayload([
        { name: milkName, quantity: "1 cup", category: "dairy", optional: false },
        { name: `${eggName}s`, quantity: "2 large", category: "protein", optional: false },
      ]),
    );

    const res = await POST(generateReq({ prompt: "custard" }, user.token));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.error).toBeNull();
    expect(json.data.recipe.ingredients[0].catalogMatch).toMatchObject({
      id: milkId,
      name: milkName,
    });
    expect(json.data.recipe.ingredients[1].catalogMatch).toMatchObject({
      id: eggId,
      name: eggName,
    });
  });

  it("does not match partial substrings like milk to almond milk or cream to sour cream", async () => {
    const user = await createUser();
    const suffix = randomUUID().slice(0, 6);
    const milkWord = `milk${suffix}`;
    const creamWord = `cream${suffix}`;

    await db.insert(ingredientCatalog).values([
      {
        id: randomUUID(),
        name: `almond ${milkWord}`,
        nameNormalized: `almond ${milkWord}`,
        category: "dairy",
        isBuiltin: 0,
      },
      {
        id: randomUUID(),
        name: `butter${milkWord}`,
        nameNormalized: `butter${milkWord}`,
        category: "dairy",
        isBuiltin: 0,
      },
      {
        id: randomUUID(),
        name: `sour ${creamWord}`,
        nameNormalized: `sour ${creamWord}`,
        category: "dairy",
        isBuiltin: 0,
      },
    ]);

    vi.spyOn(activeProvider, "generateWithActiveProvider").mockResolvedValue(
      validGeneratedPayload([
        { name: milkWord, quantity: "1 cup", category: "dairy", optional: false },
        { name: creamWord, quantity: "1/2 cup", category: "dairy", optional: false },
      ]),
    );

    const res = await POST(generateReq({ prompt: "creamy sauce" }, user.token));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.error).toBeNull();
    expect(json.data.recipe.ingredients[0]).toMatchObject({
      name: milkWord,
      catalogMatch: null,
    });
    expect(json.data.recipe.ingredients[1]).toMatchObject({
      name: creamWord,
      catalogMatch: null,
    });
  });

  it("does not strip parentheticals or commas when matching AI-generated ingredients", async () => {
    const user = await createUser();
    const suffix = randomUUID().slice(0, 6);
    const flourWord = `flour${suffix}`;
    const oilWord = `oil${suffix}`;

    await db.insert(ingredientCatalog).values([
      {
        id: randomUUID(),
        name: flourWord,
        nameNormalized: flourWord,
        category: "pantry",
        isBuiltin: 0,
      },
      {
        id: randomUUID(),
        name: oilWord,
        nameNormalized: oilWord,
        category: "pantry",
        isBuiltin: 0,
      },
    ]);

    vi.spyOn(activeProvider, "generateWithActiveProvider").mockResolvedValue(
      validGeneratedPayload([
        { name: `${flourWord} (almond)`, quantity: "1 cup", category: "pantry", optional: false },
        { name: `${oilWord}, peanut`, quantity: "2 tbsp", category: "pantry", optional: false },
      ]),
    );

    const res = await POST(generateReq({ prompt: "stir fry" }, user.token));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.error).toBeNull();
    expect(json.data.recipe.ingredients[0]).toMatchObject({
      name: `${flourWord} (almond)`,
      catalogMatch: null,
    });
    expect(json.data.recipe.ingredients[1]).toMatchObject({
      name: `${oilWord}, peanut`,
      catalogMatch: null,
    });
  });
});
