import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Recipe } from "@home-cms/shared";
import { RecipeCard, RecipeCardSkeleton } from "./recipe-card";

const recipe: Recipe = {
  id: "r1",
  name: "Lemon pasta",
  description: null,
  instructions: null,
  servings: 4,
  prepMinutes: 5,
  cookMinutes: 15,
  complexity: 2,
  kidFriendly: 1,
  cuisine: "italian",
  foodGroups: [],
  tags: [],
  source: "user",
  imageUrl: null,
  createdByMemberId: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  avgRating: null,
};

describe("RecipeCard states", () => {
  it("keeps the photo slot with no image", () => {
    expect(renderToStaticMarkup(<RecipeCard recipe={recipe} />)).toContain("No photo yet");
  });

  it("is plain by default", () => {
    const html = renderToStaticMarkup(<RecipeCard recipe={recipe} />);
    for (const word of ["Favourite", "Selected", "Needs details", "In this week"]) expect(html).not.toContain(word);
  });

  it("says each state in words as well as icons", () => {
    const html = renderToStaticMarkup(<RecipeCard recipe={recipe} favorite selected incomplete inPlanner />);
    expect(html).toContain("Favourite");
    expect(html).toContain("Selected");
    expect(html).toContain("Needs details");
    expect(html).toContain("In this week");
    expect(html).toContain("ring-primary");
  });

  it("renders a menu passed in", () => {
    expect(renderToStaticMarkup(<RecipeCard recipe={recipe} menu={<button>Actions</button>} />)).toContain("Actions");
  });

  it("has a busy skeleton with a text label", () => {
    const html = renderToStaticMarkup(<RecipeCardSkeleton />);
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Loading recipe");
  });
});
