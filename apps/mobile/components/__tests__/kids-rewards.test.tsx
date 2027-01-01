import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { apiClient } from "@/lib/api/client";
import { useChildLogin } from "@/lib/hooks/use-child-login";
import KidsRewardsScreen from "../../app/kids/rewards";

jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/lib/api/client", () => ({ apiClient: { get: jest.fn(), post: jest.fn() } }));
const api = apiClient as unknown as Record<"get" | "post", jest.Mock>;

const reward = (id: string, name: string, cost: number, costType = "points", active = 1) => ({ id, name, cost, costType, active });
let points = 0;
let rewards: unknown[] = [];

async function open() {
  await render(<KidsRewardsScreen />);
  await act(async () => {});
}
async function press(element: Parameters<typeof fireEvent.press>[0]) {
  await fireEvent.press(element);
  await act(async () => {});
}
async function redeemMovie() {
  await press(screen.getByLabelText("Get Movie night"));
  for (const digit of "2468") await fireEvent.press(screen.getByLabelText(`Digit ${digit}`));
  await press(screen.getByText("Confirm"));
}

beforeEach(() => {
  useChildLogin.setState({ member: { id: "robin", name: "Robin" } });
  points = 30;
  rewards = [reward("r1", "Movie night", 20), reward("r2", "Zoo trip", 100), reward("r3", "Old one", 1, "points", 0)];
  api.post.mockReset();
  api.get.mockReset().mockImplementation(async (path: string) => {
    if (path === "/rewards") return { data: rewards, error: null };
    if (path === "/household") return { data: { timeZone: "UTC", currency: "EUR" }, error: null };
    return { data: { memberId: "robin", points, currencyCents: 250 }, error: null };
  });
});

describe("a child's rewards", () => {
  it("show their own points, what they can get, and how far off the rest is", async () => {
    await open();
    expect(api.get).toHaveBeenCalledWith("/family-members/{id}/balance", { path: { id: "robin" } });
    expect(screen.getByText(/You have 30 points/)).toBeTruthy();
    expect(screen.getByLabelText("Get Movie night")).toBeTruthy();
    expect(screen.queryByLabelText("Get Zoo trip")).toBeNull();
    expect(screen.getByText("70 points to go")).toBeTruthy();
    expect(screen.queryByText("Old one")).toBeNull();
  });

  it("write money in the household's currency", async () => {
    rewards = [reward("r4", "Pocket money", 200, "currency")];
    await open();
    expect(screen.getByText(/€2\.50|2,50\s*€/)).toBeTruthy();
    expect(screen.getByText(/^(€2\.00|2,00\s*€)$/)).toBeTruthy();
  });

  it("take the points once a parent has typed the PIN", async () => {
    api.post.mockImplementation(async () => {
      points = 10;
      return { data: {}, error: null };
    });
    await open();
    await redeemMovie();
    expect(api.post).toHaveBeenCalledWith("/rewards/{id}/redeem", {
      path: { id: "r1" },
      body: { memberId: "robin", pin: "2468" },
    });
    expect(screen.getByText("Movie night is yours!")).toBeTruthy();
    expect(screen.getByText(/You have 10 points/)).toBeTruthy();
    expect(screen.queryByLabelText("Get Movie night")).toBeNull();
  });

  it.each([
    ["FORBIDDEN", "Incorrect PIN, try again"],
    ["PIN_LOCKED", "Too many incorrect PIN attempts. Try again later."],
    ["VALIDATION_ERROR", "That couldn't be redeemed. Check your points and try again."],
  ])("explain a refusal (%s) in their own words", async (code, message) => {
    api.post.mockResolvedValue({ data: null, error: { code, message: "server text" } });
    await open();
    await redeemMovie();
    expect(screen.getByText(message)).toBeTruthy();
    expect(screen.queryByText("server text")).toBeNull();
    expect(screen.queryByText(/is yours/)).toBeNull();
  });

  it("show the points as they are now when the answer is lost", async () => {
    api.post.mockImplementation(async () => {
      points = 10;
      throw new Error("offline");
    });
    await open();
    await redeemMovie();
    expect(screen.getByText(/Movie night may already be yours/)).toBeTruthy();
    expect(screen.getByText(/You have 10 points/)).toBeTruthy();
    expect(screen.queryByText("Confirm")).toBeNull();
  });

  it("can't be paid for twice from old points when the connection is gone", async () => {
    await open();
    const online = api.get.getMockImplementation()!;
    api.get.mockRejectedValue(new Error("offline"));
    api.post.mockImplementation(async () => {
      points = 10;
      throw new Error("offline");
    });
    await redeemMovie();
    expect(screen.queryByText(/You have/)).toBeNull();
    expect(screen.queryByLabelText("Get Movie night")).toBeNull();

    api.get.mockImplementation(online);
    await press(screen.getByText("Try again"));
    expect(screen.getByText(/You have 10 points/)).toBeTruthy();
    expect(screen.getByText(/may already be yours/)).toBeTruthy();
    expect(screen.queryByLabelText("Get Movie night")).toBeNull();
  });

  it("say so when they can't be loaded", async () => {
    api.get.mockRejectedValue(new Error("offline"));
    await open();
    expect(screen.getByText("Your points couldn't be loaded. Try again later.")).toBeTruthy();
  });
});
