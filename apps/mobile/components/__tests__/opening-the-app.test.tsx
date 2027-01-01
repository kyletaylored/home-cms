import React from "react";
import { AppState, BackHandler, Text } from "react-native";
import { DEFAULT_THEME, type ThemeSettings } from "@home-cms/shared";
import { act, fireEvent, renderRouter, screen, type RenderResult } from "expo-router/testing-library";
import { router } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { apiClient, loginToServer } from "@/lib/api/client";
import { useChildLogin } from "@/lib/hooks/use-child-login";
import { useKidSession } from "@/lib/hooks/use-kid-session";
import { useKidsMode } from "@/lib/hooks/use-kids-mode";
import { useSignedIn } from "@/lib/hooks/use-signed-in";
import { useThemeSettings } from "@/lib/hooks/use-theme-settings";
import { withoutWaiting } from "@/test/without-waiting";
import RootLayout from "../../app/_layout";
import * as tabsLayout from "../../app/(tabs)/_layout";
import * as kidsLayout from "../../app/kids/_layout";
import ConnectScreen from "../../app/connect";
import RecipesScreen from "../../app/(tabs)/recipes/index";
import NotificationsScreen from "../../app/notifications/index";
import NewRecipeScreen from "../../app/recipes/new";
import SettingsScreen from "../../app/(tabs)/settings/index";
import StartScreen from "../../app/index";

const mockStored = new Map<string, string>();
let mockRole: string | null = "admin"; // null: the server can't be reached
let mockTheme: ThemeSettings | null = null;
const mockGet = async (path: string) => {
  if (path === "/household" && mockTheme) return { data: { timeZone: "UTC", currency: "USD", theme: mockTheme }, error: null };
  if (path === "/notifications") {
    return { data: [{ id: "n1", title: "Dishes are done", body: null, linkHref: "/chores", readAt: null, createdAt: null }], error: null };
  }
  if (path === "/auth/me") {
    if (!mockRole) throw new Error("offline");
    return { data: { id: "user-1", role: mockRole }, error: null };
  }
  if (path === "/family-members" && mockRole === "child") {
    return { data: [{ id: "other", name: "Sam", userId: null }, { id: "robin", name: "Robin", userId: "user-1" }], error: null };
  }
  return { data: null, error: null };
};
jest.mock("expo-secure-store", () => ({
  // Takes a moment, as on a phone, so the app is on screen before it knows who is signed in.
  getItemAsync: jest.fn(async (key: string) => {
    await new Promise((resolve) => setTimeout(resolve, 1));
    return mockStored.get(key) ?? null;
  }),
  setItemAsync: jest.fn(async (key: string, value: string) => void mockStored.set(key, value)),
  deleteItemAsync: jest.fn(async (key: string) => void mockStored.delete(key)),
}));
jest.mock("@/lib/api/client", () => ({
  SECURE_STORE_KEYS: { SERVER_URL: "SERVER_URL", ACCESS_TOKEN: "ACCESS_TOKEN", REFRESH_TOKEN: "REFRESH_TOKEN" },
  apiClient: { post: jest.fn(async () => ({ data: null, error: null })), get: jest.fn((path: string) => mockGet(path)) },
  whenSignedOut: jest.fn(),
  checkServerHealth: jest.fn(async () => true),
  loginToServer: jest.fn(async (url: string, _user: string, password: string) => {
    if (password !== "right") return { success: false, error: "invalid_credentials" };
    mockStored.set("SERVER_URL", url).set("ACCESS_TOKEN", "token");
    return { success: true };
  }),
}));
jest.mock("@/lib/cache/local-cache", () => ({
  cacheRecipes: jest.fn(),
  getCachedRecipes: jest.fn(async () => []),
  cacheTimeZone: jest.fn(),
  cacheTheme: jest.fn(async () => {}),
  getCachedTheme: jest.fn(async () => null),
}));
jest.mock("expo-splash-screen", () => ({ preventAutoHideAsync: jest.fn(), hideAsync: jest.fn() }));
jest.mock("expo-camera", () => ({ CameraView: () => null, useCameraPermissions: () => [{ granted: true }, jest.fn()] }));
jest.mock("react-native-gesture-handler", () => ({ GestureHandlerRootView: "View" }));
jest.mock("../../global.css", () => ({}), { virtual: true });

const page = (name: string) => () => <Text>{name}</Text>;
const TABS = ["planner", "recipes", "shopping", "chores", "rewards", "settings"];

type App = RenderResult & { getPathname(): string };
let app: App;

const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(1000)));

const plannerOpened = jest.fn();
function PlannerScreen() {
  React.useEffect(() => plannerOpened(), []);
  return <Text>planner</Text>;
}

/** Starts the app as if it had just been opened: what is stored stays, what was in memory is gone. */
async function openApp(initialUrl = "/") {
  await app?.unmount();
  useKidsMode.setState({ on: false });
  useSignedIn.setState({ signedIn: false });
  useChildLogin.setState({ member: null });
  useKidSession.setState({ memberId: null, memberName: null });
  useThemeSettings.setState({ settings: DEFAULT_THEME });
  app = await renderRouter(
    {
      _layout: RootLayout,
      index: StartScreen,
      connect: ConnectScreen,
      "(tabs)/_layout": tabsLayout,
      ...Object.fromEntries(TABS.map((tab) => [`(tabs)/${tab}/index`, page(tab)])),
      "(tabs)/planner/index": PlannerScreen,
      "(tabs)/settings/index": SettingsScreen,
      "(tabs)/recipes/index": RecipesScreen,
      "recipes/[id]": RecipeScreen,
      "recipes/new": NewRecipeScreen,
      "recipes/generate": page("generate"),
      "polls/index": page("the polls"),
      "polls/new": page("a new poll"),
      "notifications/index": NotificationsScreen,
      "kids/_layout": kidsLayout,
      ...Object.fromEntries(["browse", "picks", "chores", "lists", "rewards", "polls"].map((name) => [`kids/${name}`, page(`kids ${name}`)])),
    },
    { initialUrl },
  ) as unknown as App;
  await settle();
}

async function press(element: Parameters<typeof fireEvent.press>[0]) {
  await withoutWaiting(() => fireEvent.press(element));
  await settle();
}

async function signIn(password: string) {
  await fireEvent.changeText(screen.getByPlaceholderText(/^http/), "http://home");
  await fireEvent.changeText(screen.getByPlaceholderText("Username"), "parent");
  await fireEvent.changeText(screen.getByPlaceholderText("Password"), password);
  await press(screen.getByText("Connect"));
}

const recipeOpened = jest.fn();
function RecipeScreen() {
  React.useEffect(() => recipeOpened(), []);
  return <Text>a recipe</Text>;
}

async function fillInRecipe() {
  await fireEvent.changeText(screen.getByPlaceholderText("Recipe name"), "Soup");
  await press(screen.getByText("Save recipe"));
}

async function goBack() {
  await act(() => router.back());
  await settle();
}

async function openPinSheet() {
  await press(screen.getAllByLabelText("Parent exit")[0]);
}

async function enterPin() {
  for (const digit of "1234") await fireEvent.press(screen.getByLabelText(`Digit ${digit}`));
  await press(screen.getByText("Confirm"));
}

/** In the main app, with no Kids Mode left behind it for the back button to return to. */
async function expectOut() {
  expect(app.getPathname()).toBe("/planner");
  expect(router.canGoBack()).toBe(false);
  expect(useKidsMode.getState().on).toBe(false);
  expect(mockStored.has("KIDS_MODE")).toBe(false);
}

async function expectNoWayPastSignIn() {
  expect(app.getPathname()).toBe("/connect");
  for (const link of ["/shopping", "/", "/kids/browse"] as const) {
    await act(() => router.push(link as "/shopping"));
    await settle();
    expect(app.getPathname()).toBe("/connect");
  }
}

/** Each way of being in Kids Mode has a different navigation stack under it. */
const WAYS_IN: [string, () => Promise<void>][] = [
  [
    "opened from the planner",
    async () => {
      await openApp();
      await press(screen.getAllByLabelText("Open kids mode")[0]);
    },
  ],
  [
    "reopened after a restart",
    async () => {
      mockStored.set("KIDS_MODE", "1");
      await openApp();
    },
  ],
  [
    "returned to from a link",
    async () => {
      mockStored.set("KIDS_MODE", "1");
      await openApp();
      await act(() => router.push("/(tabs)/settings"));
      await settle();
    },
  ],
];

beforeEach(() => {
  mockRole = "admin";
  mockTheme = null;
  mockStored.clear();
  mockStored.set("SERVER_URL", "http://home").set("ACCESS_TOKEN", "token");
});

describe("opening the app", () => {
  it("opens the planner when signed in", async () => {
    await openApp();
    await expectOut();
  });

  it("opens the screen a link asks for", async () => {
    await openApp("/shopping");
    expect(app.getPathname()).toBe("/shopping");
  });

  it.each(["/", "/connect", "/shopping", "/kids/browse"])("asks for a sign-in first when signed out, at %s", async (url) => {
    mockStored.clear();
    await openApp(url);
    expect(app.getPathname()).toBe("/connect");
    expect(router.canGoBack()).toBe(false);

    await expectNoWayPastSignIn();
    await signIn("wrong");
    expect(app.getPathname()).toBe("/connect");
    await signIn("right");
    await expectOut();
  });

  it("asks for a sign-in when signed out in Kids Mode", async () => {
    mockStored.clear();
    mockStored.set("KIDS_MODE", "1");
    await openApp();
    expect(app.getPathname()).toBe("/connect");
    expect(screen.queryByText("Back to Kids Mode")).toBeNull(); // nothing there works without a server
  });

  it("takes the household's theme after signing in and each time it is opened again, and drops it on disconnect", async () => {
    const harbor: ThemeSettings = { surface: "cool", accent: "#1f4e8c", corners: "soft", mode: "light" };
    mockTheme = harbor;
    mockStored.clear();
    await openApp();
    expect(useThemeSettings.getState().settings).toEqual(DEFAULT_THEME); // nobody has signed in yet

    await signIn("right");
    expect(useThemeSettings.getState().settings).toEqual(harbor);

    mockTheme = { ...harbor, mode: "dark" };
    await act(() => (AppState.addEventListener as jest.Mock).mock.calls.forEach(([, listener]) => listener("active")));
    await settle();
    expect(useThemeSettings.getState().settings).toEqual(mockTheme);

    await press(screen.getByText("Settings"));
    await press(screen.getByText("Disconnect"));
    expect(useThemeSettings.getState().settings).toEqual(DEFAULT_THEME);
  });

  it.each([
    ["drops the last household's theme on another server", "http://other", DEFAULT_THEME],
    ["keeps the theme on the same server", "http://home", { ...DEFAULT_THEME, mode: "dark" }],
  ])("%s, when it can't be loaded after signing in", async (_name, url, expected) => {
    mockTheme = { ...DEFAULT_THEME, mode: "dark" };
    await openApp();
    mockTheme = null;
    await act(() => router.push("/connect"));
    await settle();
    await fireEvent.changeText(screen.getByPlaceholderText(/^http/), url);
    await fireEvent.changeText(screen.getByPlaceholderText("Username"), "parent");
    await fireEvent.changeText(screen.getByPlaceholderText("Password"), "right");
    await press(screen.getByText("Connect"));
    expect(app.getPathname()).toBe("/planner");
    expect(useThemeSettings.getState().settings).toEqual(expected);
  });

  it("has a tab for each section, and none for the screens inside them", async () => {
    await openApp();
    for (const tab of ["Recipes", "Shopping", "Chores", "Rewards", "Settings"]) expect(screen.getByText(tab)).toBeTruthy();
    expect(screen.queryAllByText(/^recipes\/|^(Recipe|New recipe|Generate a recipe)$/)).toHaveLength(0);
  });

  it("goes back from any number of recipes to the tab they were opened from", async () => {
    await openApp("/shopping");
    for (const id of ["1", "2"]) {
      await act(() => router.push(`/recipes/${id}`));
      await settle();
      expect(app.getPathname()).toBe(`/recipes/${id}`);
    }
    await goBack();
    await goBack();
    expect(app.getPathname()).toBe("/shopping");
  });

  it("goes back to the list, not to the filled-in form, after saving a new recipe", async () => {
    await openApp("/recipes");
    const loads = () => (apiClient.get as jest.Mock).mock.calls.filter(([path]) => path === "/recipes").length;
    await press(screen.getByText("New recipe"));
    const before = loads();
    (apiClient.post as jest.Mock).mockResolvedValueOnce({ data: { id: "1" }, error: null });
    await fillInRecipe();
    expect(app.getPathname()).toBe("/recipes/1");
    await goBack();
    expect(app.getPathname()).toBe("/recipes");
    expect(loads()).toBe(before + 1); // so the new recipe is listed
  });

  it("stays on the list when a recipe finishes saving after going back", async () => {
    await openApp("/recipes");
    await press(screen.getByText("New recipe"));
    let finish = (_res: unknown) => {};
    (apiClient.post as jest.Mock).mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    await fillInRecipe();
    await goBack();
    finish({ data: { id: "1" }, error: null });
    await settle();
    expect(app.getPathname()).toBe("/recipes");
  });

  it.each([
    ["once when signed in", 1, () => {}],
    ["not at all when signed out", 0, () => mockStored.clear()],
    ["not at all in Kids Mode", 0, () => void mockStored.set("KIDS_MODE", "1")],
  ])("loads the planner %s", async (_name, times, prepare) => {
    prepare();
    plannerOpened.mockClear();
    await openApp();
    expect(plannerOpened).toHaveBeenCalledTimes(times);
  });

  it("opens the polls from the tabs, and from a link with the tabs behind them", async () => {
    await openApp();
    await press(screen.getByLabelText("Polls"));
    expect(app.getPathname()).toBe("/polls");
    await openApp("/polls");
    expect(app.getPathname()).toBe("/polls");
    await goBack();
    expect(app.getPathname()).toBe("/planner");
  });

  it.each([
    ["/connect", () => mockStored.clear()],
    ["/kids/browse", () => void mockStored.set("KIDS_MODE", "1")],
  ])("leads a recipe link to %s, with nothing behind it", async (path, prepare) => {
    prepare();
    plannerOpened.mockClear();
    await openApp("/recipes/1");
    expect(app.getPathname()).toBe(path);
    expect(plannerOpened).not.toHaveBeenCalled();
    expect(router.canGoBack()).toBe(false);
  });

  it("opens a notification's screen in the tabs that are already open", async () => {
    await openApp();
    plannerOpened.mockClear();
    for (let i = 0; i < 2; i++) {
      await act(() => router.push("/notifications"));
      await settle();
      await press(screen.getByText("Dishes are done"));
      expect(app.getPathname()).toBe("/chores");
    }
    await goBack();
    expect(app.getPathname()).toBe("/planner");
    expect(router.canGoBack()).toBe(false);
    expect(plannerOpened).not.toHaveBeenCalled(); // a second set of tabs would open it again
  });

  it("opens the generator from the recipes", async () => {
    await openApp("/recipes");
    await press(screen.getByText("Generate"));
    expect(app.getPathname()).toBe("/recipes/generate");
  });

  it("has the tabs behind a recipe opened by a link", async () => {
    recipeOpened.mockClear();
    await openApp("/recipes/1");
    expect(app.getPathname()).toBe("/recipes/1");
    expect(recipeOpened).toHaveBeenCalledTimes(1);
    await goBack();
    expect(app.getPathname()).toBe("/planner");
  });

  it("signs in again after Disconnect, without a restart", async () => {
    await openApp("/settings");
    await press(screen.getByText("Disconnect"));
    expect(app.getPathname()).toBe("/connect");
    expect(screen.getByPlaceholderText(/^http/).props.value).toBe(""); // not the server it has just left
    expect(mockStored.size).toBe(0);
    await expectNoWayPastSignIn();
    await signIn("right");
    await expectOut();
  });

  it("closes the QR scanner with Android's Back button", async () => {
    mockStored.clear();
    await openApp("/connect");
    await press(screen.getByText("Scan QR code"));
    expect(screen.getByText("Cancel")).toBeTruthy();
    await fireEvent(screen.getByText("Cancel"), "requestClose");
    await settle();
    expect(screen.queryByText("Cancel")).toBeNull();
    expect(app.getPathname()).toBe("/connect");
  });

  it.each([
    ["signed in", "planner", () => {}],
    ["signed out", "Connect", () => mockStored.clear()],
    ["in Kids Mode", "kids browse", () => void mockStored.set("KIDS_MODE", "1")],
  ])("keeps the splash screen up until the right screen shows, %s", async (_name, screenText, prepare) => {
    const shown: string[][] = [];
    const hide = jest.spyOn(SplashScreen, "hideAsync").mockImplementation(async () => {
      shown.push(["planner", "Connect", "kids browse"].filter((text) => screen.queryByText(text)));
    });
    prepare();
    await openApp();
    expect(shown).toEqual([[screenText]]);
    hide.mockRestore();
  });
});

describe("Kids Mode across restarts", () => {
  it("reopens in Kids Mode when it was closed there", async () => {
    await openApp();
    await press(screen.getAllByLabelText("Open kids mode")[0]);
    expect(app.getPathname()).toBe("/kids/browse");

    await openApp();
    expect(app.getPathname()).toBe("/kids/browse");
  });

  it("keeps a link to another screen inside Kids Mode", async () => {
    await openApp("/kids/browse");
    await openApp("/settings");
    expect(app.getPathname()).toBe("/kids/browse");

    await act(() => router.push("/(tabs)/settings"));
    await settle();
    expect(app.getPathname()).toBe("/kids/browse");
  });

  it.each(WAYS_IN)("stays off after leaving with the PIN, %s", async (_name, getIn) => {
    await getIn();
    (apiClient.post as jest.Mock).mockResolvedValue({ data: { valid: true }, error: null });
    await openPinSheet();
    await enterPin();
    await expectOut();

    await openApp();
    expect(app.getPathname()).toBe("/planner");
  });

  it("stays on after a wrong PIN", async () => {
    await openApp("/kids/browse");
    (apiClient.post as jest.Mock).mockResolvedValue({ data: { valid: false }, error: null });
    await openPinSheet();
    await enterPin();
    await openApp();
    expect(app.getPathname()).toBe("/kids/browse");
  });

  it.each(WAYS_IN)("lets a parent out by signing in, and nobody else, %s", async (_name, getIn) => {
    await getIn();
    await openPinSheet();
    await press(screen.getByText("Sign in instead"));
    expect(app.getPathname()).toBe("/connect");
    expect(router.canGoBack()).toBe(false); // on iOS, Kids Mode would cover it

    await signIn("wrong");
    expect(app.getPathname()).toBe("/connect");
    expect(useKidsMode.getState().on).toBe(true);

    await signIn("right");
    await expectOut();
  });

  it("goes back from the sign-in screen to Kids Mode", async () => {
    await openApp();
    await press(screen.getAllByLabelText("Open kids mode")[0]);
    await openPinSheet();
    await press(screen.getByText("Sign in instead"));
    await press(screen.getByText("Back to Kids Mode"));
    expect(app.getPathname()).toBe("/kids/browse");
  });

  it("can't go back to Kids Mode while a sign-in is still running", async () => {
    await openApp("/kids/browse");
    await openPinSheet();
    await press(screen.getByText("Sign in instead"));
    (loginToServer as jest.Mock).mockReturnValueOnce(new Promise(() => {}));
    await signIn("right");
    await press(screen.getByText("Back to Kids Mode"));
    expect(app.getPathname()).toBe("/connect");
  });

  it("asks for the PIN on Android's back button after a restart", async () => {
    await openApp("/kids/browse");
    const listen = jest.spyOn(BackHandler, "addEventListener");
    await openApp();
    expect(screen.queryByText("Enter parent PIN")).toBeNull();
    // Android asks the newest listener first, and stops at one that returns true.
    const listeners = listen.mock.calls.filter(([event]) => event === "hardwareBackPress").map(([, onBack]) => onBack);
    await act(() => expect(listeners.reverse().some((onBack) => onBack({} as never))).toBe(true));
    expect(screen.getByText("Enter parent PIN")).toBeTruthy();
    expect(app.getPathname()).toBe("/kids/browse");
    listen.mockRestore();
  });
});

describe("a child's own login", () => {
  const expectKid = () => {
    expect(app.getPathname()).toBe("/kids/browse");
    expect(useKidSession.getState()).toMatchObject({ memberId: "robin", memberName: "Robin" });
  };

  async function signInAsChild() {
    mockStored.clear();
    mockRole = "child";
    await openApp();
    await signIn("right");
  }

  it("opens Kids Mode as that child, and again after a restart without the server", async () => {
    await signInAsChild();
    expectKid();
    expect(router.canGoBack()).toBe(false);
    mockRole = null;
    await openApp("/settings");
    expectKid();
  });

  it("signs out, and doesn't open the main app, after the PIN", async () => {
    await signInAsChild();
    (apiClient.post as jest.Mock).mockResolvedValue({ data: { valid: true }, error: null });
    await press(screen.getAllByLabelText("Sign out")[0]);
    await enterPin();
    expect(app.getPathname()).toBe("/connect");
    expect(mockStored.size).toBe(0);
    expect(screen.queryByText("Back to Kids Mode")).toBeNull();
    mockRole = "admin";
    await signIn("right");
    await expectOut();
    expect(useKidSession.getState().memberId).toBeNull();
  });

  it("follows a change of role at the next start", async () => {
    await openApp();
    mockRole = "child";
    await openApp();
    expectKid();
    mockRole = "household_member";
    await openApp();
    expect(app.getPathname()).toBe("/planner");
    expect(useKidsMode.getState().on).toBe(false);
    expect(mockStored.has("CHILD_LOGIN")).toBe(false);
  });

  it("stays on the sign-in screen, in Kids Mode, when the server doesn't say whose login it is", async () => {
    await openApp("/kids/browse");
    await openPinSheet();
    await press(screen.getByText("Sign in instead"));
    mockRole = null;
    await signIn("right");
    expect(app.getPathname()).toBe("/connect");
    expect(screen.getByText(/didn't say whose login/)).toBeTruthy();
    expect(useKidsMode.getState().on).toBe(true);
    // Nor does a restart open the app with the session nobody checked.
    expect(mockStored.has("ACCESS_TOKEN")).toBe(false);
    mockRole = "admin";
    await openApp();
    expect(app.getPathname()).toBe("/connect");
  });
});
