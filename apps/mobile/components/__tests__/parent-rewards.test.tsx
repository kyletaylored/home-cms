import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { withoutWaiting } from "@/test/without-waiting";
import { apiClient } from "@/lib/api/client";
import RewardsScreen from "../../app/(tabs)/rewards";

let mockFocus = () => {};
jest.mock("expo-router", () => ({
  useFocusEffect: (effect: () => void) => {
    mockFocus = effect;
    jest.requireActual<typeof import("react")>("react").useEffect(effect, [effect]);
  },
}));
jest.mock("@/lib/api/client", () => ({ apiClient: { get: jest.fn(), post: jest.fn() } }));
const api = apiClient as unknown as Record<"get" | "post", jest.Mock>;

let points = 0;
const redeemButton = "Redeem Movie night for Robin";

async function open() {
  await render(<RewardsScreen />);
  await act(async () => {});
}
async function press(element: Parameters<typeof fireEvent.press>[0]) {
  await withoutWaiting(() => fireEvent.press(element));
  await act(async () => {});
}
async function redeemMovie() {
  await press(screen.getByLabelText(redeemButton));
  for (const digit of "2468") await fireEvent.press(screen.getByLabelText(`Digit ${digit}`));
  await press(screen.getByText("Confirm"));
}
/** The server takes the points, but its answer never arrives. */
function loseTheAnswer() {
  api.post.mockImplementation(async () => {
    points = 25;
    throw new Error("offline");
  });
}

beforeEach(() => {
  points = 45;
  api.post.mockReset();
  api.get.mockReset().mockImplementation(async (path: string) => {
    if (path === "/rewards") return { data: [{ id: "r1", name: "Movie night", cost: 20, costType: "points", active: 1 }], error: null };
    if (path === "/family-members") return { data: [{ id: "robin", name: "Robin" }], error: null };
    if (path === "/household") return { data: { timeZone: "UTC", currency: "EUR" }, error: null };
    return { data: { memberId: "robin", points, currencyCents: 0 }, error: null };
  });
});

describe("the parents' rewards screen", () => {
  it("shows the new balance after a redemption", async () => {
    api.post.mockImplementation(async () => {
      points = 25;
      return { data: {}, error: null };
    });
    await open();
    expect(screen.getByText(/45 pts/)).toBeTruthy();
    await redeemMovie();
    expect(screen.getByText(/25 pts/)).toBeTruthy();
    expect(screen.queryByText("Confirm")).toBeNull();
    expect(screen.queryByText(/may already be redeemed/)).toBeNull();
  });

  it.each([
    ["FORBIDDEN", "Incorrect PIN, try again"],
    ["PIN_LOCKED", "Too many incorrect PIN attempts. Try again later."],
    ["VALIDATION_ERROR", "That couldn't be redeemed. Check the balance and try again."],
  ])("keeps the PIN pad open and explains a refusal (%s) in its own words", async (code, message) => {
    api.post.mockResolvedValue({ data: null, error: { code, message: "server text" } });
    await open();
    await redeemMovie();
    expect(screen.getByText(message)).toBeTruthy();
    expect(screen.queryByText("server text")).toBeNull();
    expect(screen.getByText("Confirm")).toBeTruthy();
  });

  it("closes the PIN pad and shows the balance as it is now when the answer is lost", async () => {
    loseTheAnswer();
    await open();
    await redeemMovie();
    expect(screen.getByText(/Movie night may already be redeemed/)).toBeTruthy();
    expect(screen.getByText(/25 pts/)).toBeTruthy();
    expect(screen.queryByText("Confirm")).toBeNull();
  });

  it("can't redeem again from an old balance when the connection is gone", async () => {
    loseTheAnswer();
    await open();
    const online = api.get.getMockImplementation()!;
    api.get.mockRejectedValue(new Error("offline"));
    await redeemMovie();
    expect(screen.queryByText(/\d+ pts ·/)).toBeNull();
    expect(screen.queryByLabelText(redeemButton)).toBeNull();

    api.get.mockImplementation(online);
    await press(screen.getByText("Try again"));
    expect(screen.getByText(/25 pts/)).toBeTruthy();
    expect(screen.getByLabelText(redeemButton)).toBeTruthy();
    expect(screen.getByText(/may already be redeemed/)).toBeTruthy();
  });

  it.each([
    ["is lost", () => Promise.reject(new Error("offline"))],
    ["arrives", async () => ({ data: {}, error: null })],
  ])("closes a PIN pad opened again for the same reward once the first answer %s", async (_when, answer) => {
    let finish = () => {};
    api.post.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = () => {
            points = 25;
            resolve(answer());
          };
        }),
    );
    await open();
    await redeemMovie();
    await press(screen.getByText("Cancel"));
    await press(screen.getByLabelText(redeemButton));
    expect(screen.getByText("Confirm")).toBeTruthy();

    await act(async () => finish());
    expect(screen.queryByText("Confirm")).toBeNull();
    expect(screen.getByText(/25 pts/)).toBeTruthy();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it("ignores a slow balance from before a redemption", async () => {
    await open();
    const online = api.get.getMockImplementation()!;
    let answerLate = () => {};
    api.get.mockImplementation((path: string) => {
      if (path !== "/family-members/{id}/balance") return online(path);
      const old = online(path); // read before the redemption
      return new Promise((resolve) => (answerLate = () => resolve(old)));
    });
    await act(async () => mockFocus());
    api.get.mockImplementation(online);
    api.post.mockImplementation(async () => {
      points = 25;
      return { data: {}, error: null };
    });
    await redeemMovie();
    await act(async () => answerLate());
    expect(screen.getByText(/25 pts/)).toBeTruthy();
    expect(screen.queryByText(/45 pts/)).toBeNull();
  });

  it.each(["/rewards", "/family-members", "/family-members/{id}/balance"])("says so when %s can't be loaded", async (broken) => {
    const online = api.get.getMockImplementation()!;
    api.get.mockImplementation((path: string) => (path === broken ? Promise.reject(new Error("offline")) : online(path)));
    await open();
    expect(screen.getByText("The balances couldn't be loaded. Try again later.")).toBeTruthy();
    expect(screen.queryByText(/0 pts/)).toBeNull();
    expect(screen.queryByText("No rewards yet")).toBeNull();
  });
});
