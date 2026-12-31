import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { withoutWaiting } from "@/test/without-waiting";
import NewRecipeScreen from "../../app/recipes/new";
import GenerateRecipeScreen from "../../app/recipes/generate";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace }),
  useNavigation: () => ({ isFocused: () => true }),
}));
jest.mock("expo-secure-store", () => ({ getItemAsync: jest.fn(async () => "http://home") }));

const OFFLINE = "The server can't be reached. Check your connection, then try again.";
const GENERATED = { name: "Lentil soup", description: "Warm", instructions: "Simmer", ingredients: [], foodGroups: [], tags: [] };

const mockFetch = jest.fn();
globalThis.fetch = mockFetch as unknown as typeof fetch;

const reply = (data: unknown) => mockFetch.mockResolvedValueOnce({ status: 200, json: async () => ({ data, error: null }) });
const refuse = (code: string, message = "[{ zod }]") =>
  mockFetch.mockResolvedValueOnce({ status: 400, json: async () => ({ data: null, error: { code, message } }) });
/** An error page instead of JSON. */
const crash = () =>
  mockFetch.mockResolvedValueOnce({
    status: 500,
    json: async () => {
      throw new SyntaxError("Unexpected token <");
    },
  });
const goOffline = () => mockFetch.mockRejectedValueOnce(new TypeError("Network request failed"));
/** Never answers, like a server that is too slow, until the app gives up. */
const hang = () =>
  mockFetch.mockImplementationOnce(
    (_url, { signal }) =>
      new Promise((_resolve, reject) =>
        signal.addEventListener("abort", () => reject(new Error("fetch failed: Fetch request has been canceled"))),
      ),
  );

const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
async function press(label: string) {
  await withoutWaiting(() => fireEvent.press(screen.getByText(label)));
  await wait(0);
}

beforeEach(() => {
  jest.useFakeTimers();
  mockFetch.mockReset();
  mockReplace.mockReset();
});
afterEach(() => jest.useRealTimers());

const FORMS: [string, () => Promise<void>][] = [
  [
    "a new recipe",
    async () => {
      await render(<NewRecipeScreen />);
      await fireEvent.changeText(screen.getByPlaceholderText("Recipe name"), "Soup");
    },
  ],
  [
    "a generated recipe",
    async () => {
      await render(<GenerateRecipeScreen />);
      await fireEvent.changeText(screen.getByPlaceholderText("Describe the meal you want"), "Soup");
      reply({ recipe: GENERATED });
      await press("Generate");
    },
  ],
];

describe.each(FORMS)("saving %s", (_name, fillIn) => {
  beforeEach(fillIn);

  it.each([
    ["offline", goOffline, OFFLINE],
    [
      "refused",
      () => refuse("VALIDATION_ERROR"),
      "The recipe wasn't saved. Check what you filled in, then try again.",
    ],
    ["not allowed", () => refuse("FORBIDDEN"), "Your account can't add recipes. Ask a family manager to add it."],
    ["signed out", () => refuse("UNAUTHORIZED"), "The recipe wasn't saved, because the app is signed out."],
    ["failing on the server", () => refuse("INTERNAL"), "The recipe wasn't saved. Try again."],
  ])("says what went wrong when %s, then saves on the next try", async (_case, fail, message) => {
    fail();
    await press("Save recipe");
    expect(screen.getByText(message)).toBeTruthy();
    expect(screen.queryByText(/zod/)).toBeNull();
    expect(screen.getByDisplayValue("Soup")).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();

    reply({ id: "1" });
    await press("Save recipe");
    expect(mockReplace).toHaveBeenCalledWith("/recipes/1");
    expect(screen.queryByText(message)).toBeNull();
  });

  it("warns that it may have been saved when the server answers with something unreadable", async () => {
    crash();
    await press("Save recipe");
    expect(screen.getByText(/The recipe may be there/)).toBeTruthy();
    expect(screen.getByText("Save recipe")).toBeTruthy();
  });

  it("warns that it may have been saved when the server is too slow", async () => {
    hang();
    await press("Save recipe");
    expect(screen.getByText("Saving")).toBeTruthy();
    await wait(5000);
    expect(screen.getByText(/The recipe may be there/)).toBeTruthy();
    expect(screen.getByText("Save recipe")).toBeTruthy();
  });

  it("saves once when the button is pressed twice", async () => {
    const before = mockFetch.mock.calls.length;
    hang();
    await press("Save recipe");
    await fireEvent.press(screen.getByText("Saving"));
    await wait(0);
    expect(mockFetch.mock.calls.length).toBe(before + 1);
  });
});

describe("generating a recipe", () => {
  beforeEach(async () => {
    await render(<GenerateRecipeScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText("Describe the meal you want"), "Soup");
  });

  it("says when it is offline, then generates on the next try", async () => {
    goOffline();
    await press("Generate");
    expect(screen.getByText(OFFLINE)).toBeTruthy();
    expect(screen.getByDisplayValue("Soup")).toBeTruthy();

    reply({ recipe: GENERATED });
    await press("Generate");
    expect(screen.getByText("Lentil soup")).toBeTruthy();
    expect(screen.queryByText(OFFLINE)).toBeNull();
  });

  it.each([
    ["AI_NOT_CONFIGURED", /isn't set up, or it didn't answer/],
    ["AI_PARSE_FAILED", /couldn't be read as a recipe/],
    ["UNAUTHORIZED", /signed out/],
    ["INTERNAL", "The recipe wasn't generated. Try again."],
  ])("words a %s error itself, without the server's text", async (code, message) => {
    refuse(code);
    await press("Generate");
    expect(screen.getByText(message)).toBeTruthy();
    expect(screen.queryByText(/zod/)).toBeNull();
  });

  it("gives the AI longer than other requests, but not forever", async () => {
    hang();
    await press("Generate");
    await wait(50_000);
    expect(screen.getByText("Generating")).toBeTruthy();
    await wait(5_000);
    expect(screen.getByText("The recipe took too long to generate. Try again.")).toBeTruthy();
    expect(screen.getByText("Generate")).toBeTruthy();
  });
});

it("keeps the newest ingredient results when an older search fails later", async () => {
  await render(<NewRecipeScreen />);
  const search = screen.getByPlaceholderText("Search ingredients");
  hang();
  await withoutWaiting(() => fireEvent.changeText(search, "e"));
  await wait(1000);
  reply([{ id: "1", name: "Eggs" }]);
  await fireEvent.changeText(search, "eg");
  await wait(5000);
  expect(screen.getByText("Eggs")).toBeTruthy();
  expect(screen.queryByText(OFFLINE)).toBeNull();
});

it("says when the server can't generate, without blaming the connection", async () => {
  await render(<GenerateRecipeScreen />);
  await fireEvent.changeText(screen.getByPlaceholderText("Describe the meal you want"), "Soup");
  crash();
  await press("Generate");
  expect(screen.getByText("The server couldn't generate a recipe. Try again later.")).toBeTruthy();
});

it("says when the ingredient search is offline", async () => {
  await render(<NewRecipeScreen />);
  goOffline();
  await fireEvent.changeText(screen.getByPlaceholderText("Search ingredients"), "egg");
  await wait(0);
  expect(screen.getByText(OFFLINE)).toBeTruthy();
});
