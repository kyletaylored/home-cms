import React from "react";
import { render, screen } from "@testing-library/react-native";
import type { Recipe } from "@home-cms/shared";
import { useSignedIn } from "@/lib/hooks/use-signed-in";
import { RecipeCard } from "../recipe-card";

const mockStored = new Map<string, string>();
jest.mock("expo-secure-store", () => ({ getItemAsync: jest.fn(async (key: string) => mockStored.get(key) ?? null) }));

const recipe = (imageUrl: string | null) =>
  ({ id: "1", name: "Soup", description: null, cuisine: null, complexity: null, avgRating: null, imageUrl }) as Recipe;

const photos = () => screen.container.queryAll((node) => node.type === "Image").map((image) => image.props.source.uri);

describe.each(["card", "featured"] as const)("RecipeCard photo, %s", (size) => {
  beforeEach(async () => {
    mockStored.set("SERVER_URL", "http://home:3000").set("ACCESS_TOKEN", "token");
    await useSignedIn.getState().refresh();
  });

  it.each([
    ["a demo photo", "/demo-recipes/soup.jpg", "http://home:3000/demo-recipes/soup.jpg"],
    ["an uploaded photo", "/api/uploads/recipes/1.jpg", "http://home:3000/api/uploads/recipes/1.jpg"],
    ["a photo from another site", "https://images.example/soup.jpg", "https://images.example/soup.jpg"],
  ])("loads %s", async (_name, imageUrl, uri) => {
    await render(<RecipeCard recipe={recipe(imageUrl)} size={size} />);
    expect(photos()).toEqual([uri]);
  });

  it("leaves the photo out when there is none", async () => {
    await render(<RecipeCard recipe={recipe(null)} size={size} />);
    expect(photos()).toEqual([]);
  });
});
