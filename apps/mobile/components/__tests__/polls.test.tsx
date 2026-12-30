import React from "react";
import { Alert, AppState } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { Poll } from "@home-cms/shared";
import { apiClient, ApiOfflineError } from "@/lib/api/client";
import { useChildLogin } from "@/lib/hooks/use-child-login";
import KidsPollsScreen from "../../app/kids/polls";
import PollsScreen from "../../app/polls/index";
import NewPollScreen from "../../app/polls/new";

const mockRouter = { push: jest.fn(), back: jest.fn() };
let mockFocused = true;
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useNavigation: () => ({ isFocused: () => mockFocused }),
  useFocusEffect: (effect: () => void) => jest.requireActual<typeof import("react")>("react").useEffect(effect, [effect]),
}));
jest.mock("@/lib/api/client", () => ({
  apiClient: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
  ApiOfflineError: jest.requireActual<typeof import("@/lib/api/client")>("@/lib/api/client").ApiOfflineError,
}));
const api = apiClient as unknown as Record<"get" | "post" | "put" | "delete", jest.Mock>;

const poll = (changes: Partial<Poll> = {}): Poll => ({
  id: "p1",
  question: "Friday dinner?",
  closesAt: null,
  open: true,
  createdByMemberId: "alex",
  createdAt: "2026-07-01T10:00:00.000Z",
  options: [
    { id: "pizza", label: "Pizza", votes: null, won: false, recipeId: null, avoidanceFlags: [] },
    { id: "tacos", label: "Tacos", votes: null, won: false, recipeId: null, avoidanceFlags: [] },
  ],
  voters: [
    { memberId: "alex", voted: false },
    { memberId: "robin", voted: true },
  ],
  myOptionId: null,
  ...changes,
});
const ended = (pizza: number, tacos: number) =>
  poll({
    open: false,
    options: [
      { id: "pizza", label: "Pizza", votes: pizza, won: pizza >= tacos, recipeId: null, avoidanceFlags: [] },
      { id: "tacos", label: "Tacos", votes: tacos, won: tacos >= pizza, recipeId: null, avoidanceFlags: [] },
    ],
    voters: [
      { memberId: "alex", voted: true },
      { memberId: "robin", voted: true },
    ],
  });

jest.mock("@/lib/cache/local-cache", () => ({ cacheTimeZone: jest.fn(), getCachedTimeZone: async () => "America/New_York" }));

const listen = jest.spyOn(AppState, "addEventListener");
let polls: Poll[] = [];
let role = "admin";
let userId = "u-alex";

async function open(screenToOpen: React.ReactElement) {
  render(screenToOpen);
  await act(async () => {});
}
async function press(element: Parameters<typeof fireEvent.press>[0]) {
  fireEvent.press(element);
  await act(async () => {});
}

beforeEach(() => {
  jest.clearAllMocks();
  listen.mockReturnValue({ remove: jest.fn() } as never);
  mockFocused = true;
  polls = [poll()];
  role = "admin";
  userId = "u-alex";
  useChildLogin.setState({ member: null });
  api.get.mockImplementation(async (path: string) => {
    if (path === "/polls") return { data: polls, error: null };
    if (path === "/auth/me") return { data: { id: userId, role }, error: null };
    if (path === "/household") return { data: { timeZone: "America/New_York" }, error: null };
    return {
      data: [
        { id: "alex", name: "Alex", userId: "u-alex", avatarColor: null },
        { id: "robin", name: "Robin", userId: "u-robin", avatarColor: null },
      ],
      error: null,
    };
  });
  api.put.mockImplementation(async () => {
    polls = [{ ...polls[0], myOptionId: "tacos", voters: polls[0].voters.map((voter) => ({ ...voter, voted: true })) }];
    return { data: polls[0], error: null };
  });
});

describe("the polls screen", () => {
  it("votes for the signed-in person, and shows their choice", async () => {
    await open(<PollsScreen />);
    expect(screen.getByText("Open until someone ends it, 1 of 2 voted")).toBeTruthy();
    expect(screen.getByLabelText("Robin, has voted")).toBeTruthy();
    await press(screen.getByLabelText("Tacos"));
    expect(api.put).toHaveBeenCalledWith("/polls/{id}/vote", { path: { id: "p1" }, body: { memberId: "alex", optionId: "tacos" } });
    expect(screen.getByText("Your vote is saved.")).toBeTruthy();
    expect(screen.getByLabelText("Tacos").props.accessibilityState.checked).toBe(true);
    expect(screen.getByLabelText("Pizza").props.accessibilityState.checked).toBe(false);
  });

  it("votes for someone else after their name, without showing your own choice as theirs", async () => {
    polls = [poll({ myOptionId: "pizza" })];
    api.put.mockResolvedValue({ data: polls[0], error: null });
    await open(<PollsScreen />);
    expect(screen.getByLabelText("Pizza").props.accessibilityState.checked).toBe(true);
    await press(screen.getByLabelText("Robin, has voted"));
    expect(screen.getByText("Robin, tap your choice.")).toBeTruthy();
    expect(screen.getByLabelText("Pizza").props.accessibilityState.checked).toBe(false);
    await press(screen.getByLabelText("Tacos"));
    expect(api.put.mock.calls[0][1].body).toEqual({ memberId: "robin", optionId: "tacos" });
    expect(screen.getByText("Robin's vote is saved.")).toBeTruthy();
    expect(screen.getByLabelText("Alex").props.accessibilityState.checked).toBe(true);
  });

  it("needs a name first when the poll isn't for you", async () => {
    polls = [poll({ voters: [{ memberId: "robin", voted: false }] })];
    await open(<PollsScreen />);
    expect(screen.getByText("Tap a name, then their choice.")).toBeTruthy();
    await press(screen.getByLabelText("Tacos"));
    expect(api.put).not.toHaveBeenCalled();
  });

  it("says so when the poll has ended meanwhile, and shows the result", async () => {
    await open(<PollsScreen />);
    polls = [ended(2, 0)];
    api.put.mockResolvedValue({ data: null, error: { code: "CONFLICT", message: "server text" } });
    await press(screen.getByLabelText("Tacos"));
    expect(screen.getByText("This poll has ended.")).toBeTruthy();
    expect(screen.getByText(/· Winner/)).toBeTruthy();
    expect(screen.getByText("2 votes")).toBeTruthy();
  });

  it("says so when a vote doesn't arrive", async () => {
    api.put.mockRejectedValue(new Error("offline"));
    await open(<PollsScreen />);
    await press(screen.getByLabelText("Tacos"));
    expect(screen.getByText("The vote couldn't be saved. Try again.")).toBeTruthy();
    expect(screen.queryByText(/vote is saved/)).toBeNull();
  });

  it("shows what was counted when the answer to a vote is lost", async () => {
    polls = [poll({ myOptionId: "pizza" })];
    api.put.mockImplementation(async () => {
      polls = [poll({ myOptionId: "tacos" })];
      throw new ApiOfflineError("Request timed out", "timeout");
    });
    await open(<PollsScreen />);
    await press(screen.getByLabelText("Tacos"));
    expect(screen.getByText(/the vote may not be saved/)).toBeTruthy();
    expect(screen.getByLabelText("Tacos").props.accessibilityState.checked).toBe(true);
  });

  it("doesn't bring back a poll that ended while a vote was on its way", async () => {
    let answer = () => {};
    api.put.mockImplementation(() => new Promise((resolve) => (answer = () => resolve({ data: poll({ myOptionId: "tacos" }), error: null }))));
    await open(<PollsScreen />);
    await press(screen.getByLabelText("Tacos"));
    polls = [ended(0, 2)];
    await act(async () => answer());
    expect(screen.getByText(/· Winner/)).toBeTruthy();
  });

  it("loads again when the app comes back to the front", async () => {
    polls = [];
    await open(<PollsScreen />);
    expect(screen.getByText("No polls yet")).toBeTruthy();
    polls = [poll()];
    await act(async () => listen.mock.calls.forEach(([, onChange]) => onChange("active")));
    expect(screen.getByText("Friday dinner?")).toBeTruthy();
  });

  it("tries again by itself when the result couldn't be loaded", async () => {
    jest.useFakeTimers({ now: new Date("2026-07-15T21:00:00Z") });
    try {
      polls = [poll({ closesAt: "2026-07-15T21:10:00.000Z" })];
      await open(<PollsScreen />);
      const online = api.get.getMockImplementation()!;
      api.get.mockRejectedValue(new Error("offline"));
      await act(async () => void (await jest.advanceTimersByTimeAsync(10 * 60 * 1000 + 2000)));
      expect(screen.getByText(/couldn't be loaded/)).toBeTruthy();
      api.get.mockImplementation(online);
      polls = [ended(2, 0)];
      await act(async () => void (await jest.advanceTimersByTimeAsync(31_000)));
      expect(screen.getByText(/· Winner/)).toBeTruthy();
      expect(screen.queryByText(/couldn't be loaded/)).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it("keeps the household's time zone when it can't be asked for", async () => {
    const online = api.get.getMockImplementation()!;
    api.get.mockImplementation((path: string) => (path === "/household" ? Promise.reject(new ApiOfflineError()) : online(path)));
    polls = [poll({ closesAt: "2099-07-15T22:30:00.000Z" })];
    await open(<PollsScreen />);
    expect(screen.getByText(/Ends .*6:30/)).toBeTruthy();
  });

  it("says that ending may have worked when the answer is lost", async () => {
    const alert = jest.spyOn(Alert, "alert").mockClear().mockImplementation(() => {});
    api.post.mockRejectedValue(new ApiOfflineError("Request timed out", "timeout"));
    await open(<PollsScreen />);
    await press(screen.getByLabelText("End poll: Friday dinner?"));
    await act(async () => alert.mock.calls[0][2]?.find((button) => button.text === "End poll")?.onPress?.());
    expect(alert.mock.calls[1]).toEqual(["The poll couldn't be ended", expect.stringContaining("may still have worked")]);
  });

  it("calls a draw a tie", async () => {
    polls = [ended(1, 1)];
    await open(<PollsScreen />);
    expect(screen.getAllByText(/· Tie/)).toHaveLength(2);
    expect(screen.queryByText(/Winner/)).toBeNull();
  });

  it("shows the end time in the household's time zone, and the result once it is reached", async () => {
    jest.useFakeTimers({ now: new Date("2026-07-15T21:00:00Z") });
    try {
      polls = [poll({ closesAt: "2026-07-15T22:30:00.000Z" })];
      await open(<PollsScreen />);
      expect(screen.getByText(/Ends .*6:30/)).toBeTruthy();
      polls = [ended(2, 0)];
      await act(async () => void (await jest.advanceTimersByTimeAsync(91 * 60 * 1000)));
      expect(screen.getByText(/· Winner/)).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  it.each([
    ["End poll: Friday dinner?", "End poll", () => expect(api.post).toHaveBeenCalledWith("/polls/{id}/close", { path: { id: "p1" } })],
    ["Delete: Friday dinner?", "Delete", () => expect(api.delete).toHaveBeenCalledWith("/polls/{id}", { path: { id: "p1" } })],
  ])("asks before a manager's %s", async (label, confirm, expectCall) => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    api.post.mockResolvedValue({ data: ended(1, 0), error: null });
    api.delete.mockResolvedValue({ data: {}, error: null });
    await open(<PollsScreen />);
    await press(screen.getByLabelText(label));
    expect(api.post).not.toHaveBeenCalled();
    expect(api.delete).not.toHaveBeenCalled();
    await act(async () => alert.mock.calls[0][2]?.find((button) => button.text === confirm)?.onPress?.());
    expectCall();
  });

  it("keeps managing polls to managers", async () => {
    role = "household_member";
    await open(<PollsScreen />);
    expect(screen.queryByText("New poll")).toBeNull();
    expect(screen.queryByText("End poll")).toBeNull();
    expect(screen.queryByText("Delete")).toBeNull();
  });

  it("says so when they can't be loaded, and tries again", async () => {
    const online = api.get.getMockImplementation()!;
    api.get.mockRejectedValue(new Error("offline"));
    await open(<PollsScreen />);
    expect(screen.getByText("The polls couldn't be loaded. Try again later.")).toBeTruthy();
    expect(screen.queryByText(/No polls yet/)).toBeNull();
    api.get.mockImplementation(online);
    await press(screen.getByText("Try again"));
    expect(screen.getByText("Friday dinner?")).toBeTruthy();
  });
});

describe("polls in Kids Mode", () => {
  beforeEach(() => {
    role = "child";
    userId = "u-robin";
    useChildLogin.setState({ member: { id: "robin", name: "Robin" } });
  });

  it("let a child vote for themselves only, with big buttons", async () => {
    await open(<KidsPollsScreen />);
    expect(screen.queryAllByRole("radio")).toHaveLength(2); // the choices, not the names
    expect(screen.getByLabelText("Tacos").props.style.minHeight).toBeGreaterThanOrEqual(56);
    expect(screen.queryByText("End poll")).toBeNull();
    await press(screen.getByLabelText("Tacos"));
    expect(api.put.mock.calls[0][1].body).toEqual({ memberId: "robin", optionId: "tacos" });
  });

  it("don't let them vote in a poll for someone else", async () => {
    polls = [poll({ voters: [{ memberId: "alex", voted: false }] })];
    await open(<KidsPollsScreen />);
    expect(screen.getByText("This poll is for someone else.")).toBeTruthy();
    await press(screen.getByLabelText("Tacos"));
    expect(api.put).not.toHaveBeenCalled();
  });

  it("show nothing to vote on with a parent's login, even from a link", async () => {
    useChildLogin.setState({ member: null });
    role = "admin";
    userId = "u-alex";
    await open(<KidsPollsScreen />);
    expect(screen.queryByText("Friday dinner?")).toBeNull();
    expect(api.get).not.toHaveBeenCalled();
  });

  it("have a tab only on a child's own login", async () => {
    await open(<KidsPollsScreen />);
    expect(screen.getAllByRole("tab")).toHaveLength(6);
    await act(async () => useChildLogin.setState({ member: null }));
    expect(screen.getAllByRole("tab")).toHaveLength(3);
  });
});

describe("a new poll", () => {
  async function fill() {
    fireEvent.changeText(screen.getByLabelText("Question"), " Friday dinner? ");
    fireEvent.changeText(screen.getByLabelText("Choice 1"), "Pizza");
    fireEvent.changeText(screen.getByLabelText("Choice 2"), "Tacos");
  }

  it("is for everyone until someone is left out, and can end by itself", async () => {
    api.post.mockResolvedValue({ data: poll(), error: null });
    await open(<NewPollScreen />);
    await fill();
    await press(screen.getByLabelText("Robin"));
    await press(screen.getByText("In 3 hours"));
    const before = Date.now();
    await press(screen.getByText("Start poll"));
    const { body } = api.post.mock.calls[0][1];
    expect(body).toMatchObject({ question: "Friday dinner?", options: ["Pizza", "Tacos"], memberIds: ["alex"] });
    expect(Math.abs(Date.parse(body.closesAt) - before - 3 * 60 * 60 * 1000)).toBeLessThan(5000);
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("has no end time unless one is chosen", async () => {
    api.post.mockResolvedValue({ data: poll(), error: null });
    await open(<NewPollScreen />);
    await fill();
    await press(screen.getByText("Start poll"));
    expect(api.post.mock.calls[0][1].body).not.toHaveProperty("closesAt");
  });

  it("says what is missing before it asks the server", async () => {
    await open(<NewPollScreen />);
    await press(screen.getByText("Start poll"));
    expect(screen.getByText("Write a question")).toBeTruthy();
    await fill();
    fireEvent.changeText(screen.getByLabelText("Choice 2"), "pizza");
    await press(screen.getByText("Start poll"));
    expect(screen.getByText("Two choices are the same")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("warns that it may have started when the answer is lost", async () => {
    api.post.mockRejectedValue(new ApiOfflineError("Request timed out", "timeout"));
    await open(<NewPollScreen />);
    await fill();
    await press(screen.getByText("Start poll"));
    expect(screen.getByText(/The poll may have started/)).toBeTruthy();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it("leaves someone who already went back where they are", async () => {
    api.post.mockResolvedValue({ data: poll(), error: null });
    await open(<NewPollScreen />);
    await fill();
    mockFocused = false;
    await press(screen.getByText("Start poll"));
    expect(mockRouter.back).not.toHaveBeenCalled();
  });
});
