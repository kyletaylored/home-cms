import React from "react";
import { BackHandler } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import KidsLayout from "../../app/kids/_layout";
import KidsPicksScreen from "../../app/kids/picks";

declare const __dirname: string;
declare function require(id: "node:fs"): {
  readdirSync(dir: string): string[];
  readFileSync(file: string, encoding: "utf8"): string;
};
const { readdirSync, readFileSync } = require("node:fs");

const mockRouter = { push: jest.fn(), replace: jest.fn() };
jest.mock("expo-router", () => {
  const Stack = () => null;
  Stack.Screen = () => null;
  return { Stack, useRouter: () => mockRouter };
});
jest.mock("@/lib/api/client", () => ({ apiClient: { get: jest.fn(async () => ({ data: [] })) } }));
jest.mock("react-native-gesture-handler", () => ({ Swipeable: () => null }));

describe("ways out of Kids Mode", () => {
  it("Done on My picks stays in Kids Mode", async () => {
    render(<KidsPicksScreen />);
    await act(async () => {});
    fireEvent.press(screen.getByText("Done"));
    expect(mockRouter.push.mock.calls).toEqual([["/kids/browse"]]);
  });

  it("Android's back button asks for the PIN", () => {
    const listen = jest.spyOn(BackHandler, "addEventListener");
    render(<KidsLayout />);
    expect(screen.queryByText("Enter parent PIN")).toBeNull();
    const onBack = listen.mock.calls.find(([event]) => event === "hardwareBackPress")![1];
    let handled: boolean | null | undefined;
    act(() => {
      handled = onBack();
    });
    expect(handled).toBe(true);
    expect(screen.getByText("Enter parent PIN")).toBeTruthy();
  });

  it("no Kids Mode screen links to a page outside it", () => {
    const folder = `${__dirname}/../../app/kids`;
    for (const file of readdirSync(folder)) {
      const source = readFileSync(`${folder}/${file}`, "utf8");
      const targets = [...source.matchAll(/(?:router\.\w+\(|href=\{?)\s*([^)}\s>]*)/g)].map((match) => match[1]);
      for (const target of targets) expect(`${file}: ${target}`).toMatch(/: "\/kids\/\w+"$/);
    }
  });
});
