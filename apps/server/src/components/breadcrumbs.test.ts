import { describe, expect, it } from "vitest";
import { canGoBack, type NavigationHistory } from "./breadcrumbs";

const ORIGIN = "http://nas.local:4663";
const history = (index: number, ...paths: string[]): NavigationHistory => ({
  currentEntry: { index },
  entries: () => paths.map((path) => ({ url: path.startsWith("http") ? path : ORIGIN + path })),
});

describe("canGoBack", () => {
  it("returns to the page the visitor came from", () => {
    expect(canGoBack(history(1, "/planner?week=2026-12-21", "/recipes/1"), ORIGIN)).toBe(true);
    expect(canGoBack(history(1, "/recipes?search=soup", "/recipes/1"), ORIGIN)).toBe(true);
  });

  it("uses the parent page when there is nothing of ours before this one", () => {
    expect(canGoBack(history(0, "/recipes/1"), ORIGIN)).toBe(false);
    expect(canGoBack(history(1, "https://example.com/", "/recipes/1"), ORIGIN)).toBe(false);
    expect(canGoBack(undefined, ORIGIN)).toBe(false);
  });

  it.each(["/login", "/setup", "/recipes/new", "/recipes/generate"])("doesn't go back to %s", (path) => {
    expect(canGoBack(history(1, path, "/recipes/1"), ORIGIN)).toBe(false);
  });
});
