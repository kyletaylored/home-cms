import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { GenerateForm } from "./generate-form";

describe("GenerateForm", () => {
  it("warns an admin and links to Settings when no AI key is configured", () => {
    const html = renderToStaticMarkup(
      <GenerateForm aiConfigured={false} aiProviderLabel="Gemini" isAdmin />,
    );
    expect(html).toContain("No Gemini API key configured");
    expect(html).toContain("Add an API key for Gemini in Settings");
    expect(html).toContain('href="/settings"');
    expect(html).toContain("disabled");
  });

  it("tells a non-admin to ask an admin without showing a Settings link", () => {
    const html = renderToStaticMarkup(
      <GenerateForm aiConfigured={false} aiProviderLabel="OpenAI" isAdmin={false} />,
    );
    expect(html).toContain("No OpenAI API key configured");
    expect(html).toContain("Ask an admin to add an API key for OpenAI in Settings");
    expect(html).not.toContain('href="/settings"');
  });

  it("hides the warning alert when an AI key is configured", () => {
    const html = renderToStaticMarkup(
      <GenerateForm aiConfigured aiProviderLabel="Gemini" isAdmin />,
    );
    expect(html).not.toContain("API key configured");
  });

  it("displays matched and unmatched ingredients with a picker control", () => {
    const html = renderToStaticMarkup(
      <GenerateForm
        aiConfigured
        aiProviderLabel="Gemini"
        isAdmin
        initialRecipe={{
          name: "Creamy Pasta",
          description: "Quick pasta",
          instructions: "Boil and stir.",
          servings: 4,
          prepMinutes: 10,
          cookMinutes: 15,
          complexity: 2,
          kidFriendly: 1,
          cuisine: "italian",
          foodGroups: ["dairy"],
          tags: [],
          ingredients: [
            {
              name: "eggs",
              quantity: "2 large",
              category: "protein",
              optional: false,
              catalogMatch: {
                id: "cat-egg",
                name: "eggs",
                nameNormalized: "eggs",
                category: "protein",
                isBuiltin: 1,
              },
            },
            {
              name: "milk",
              quantity: "1 cup",
              category: "dairy",
              optional: false,
              catalogMatch: null,
            },
          ],
        }}
      />,
    );
    expect(html).toContain("Matched ingredients");
    expect(html).toContain("eggs — 2 large");
    expect(html).toContain("Review unmatched ingredients");
    expect(html).toContain("milk — 1 cup");
    expect(html).toContain("Pick or add");
  });
});
