import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import KidsPicksScreen from "../../app/kids/picks";

declare const __dirname: string;
declare function require(id: "node:fs"): {
  readdirSync(dir: string): string[];
  readFileSync(file: string, encoding: "utf8"): string;
};
const { readdirSync, readFileSync } = require("node:fs");

const mockRouter = { push: jest.fn(), replace: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));
jest.mock("@/lib/api/client", () => ({ apiClient: { get: jest.fn(async () => ({ data: [] })) } }));
jest.mock("@/lib/household-dates", () => ({
  getHouseholdDates: async () => ({ today: "2026-12-13", weekStart: "2026-12-07" }),
}));
jest.mock("react-native-gesture-handler/ReanimatedSwipeable", () => () => null);

describe("ways out of Kids Mode", () => {
  it("Done on My picks stays in Kids Mode", async () => {
    await render(<KidsPicksScreen />);
    await act(async () => {});
    await fireEvent.press(screen.getByText("Done"));
    expect(mockRouter.push.mock.calls).toEqual([["/kids/browse"]]);
  });

  it("no Kids Mode screen links to a page outside it", () => {
    const folder = `${__dirname}/../../app/kids`;
    const files = [...readdirSync(folder).map((name) => `${folder}/${name}`), `${__dirname}/../kids-tabs.tsx`];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      const targets = [...source.matchAll(/(?:router\.\w+\(|href=\{?)\s*([^)}\s>]*)/g)].map((match) => match[1]);
      for (const target of targets) expect(`${file}: ${target}`).toMatch(/: "\/kids\/\w+"$/);
    }
  });
});
