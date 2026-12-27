import React from "react";
import { BackHandler, Text } from "react-native";
import { act, fireEvent, renderRouter, screen, type RenderResult } from "expo-router/testing-library";
import { router, SplashScreen } from "expo-router";
import { apiClient, loginToServer } from "@/lib/api/client";
import { useKidsMode } from "@/lib/hooks/use-kids-mode";
import RootLayout from "../../app/_layout";
import TabsLayout from "../../app/(tabs)/_layout";
import KidsLayout from "../../app/kids/_layout";
import ConnectScreen from "../../app/connect";

const mockStored = new Map<string, string>();
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async (key: string) => mockStored.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => void mockStored.set(key, value)),
  deleteItemAsync: jest.fn(async (key: string) => void mockStored.delete(key)),
}));
jest.mock("@/lib/api/client", () => ({
  SECURE_STORE_KEYS: { SERVER_URL: "SERVER_URL", ACCESS_TOKEN: "ACCESS_TOKEN", REFRESH_TOKEN: "REFRESH_TOKEN" },
  apiClient: { post: jest.fn() },
  checkServerHealth: jest.fn(async () => true),
  loginToServer: jest.fn(async (_url: string, _user: string, password: string) =>
    password === "right" ? { success: true } : { success: false, error: "invalid_credentials" },
  ),
}));
jest.mock("expo-camera", () => ({ CameraView: () => null, useCameraPermissions: () => [null, jest.fn()] }));
jest.mock("react-native-gesture-handler", () => ({ GestureHandlerRootView: "View" }));
jest.mock("../../global.css", () => ({}), { virtual: true });

const page = (name: string) => () => <Text>{name}</Text>;
const TABS = ["planner", "recipes", "shopping", "chores", "rewards", "settings"];

type App = RenderResult & { getPathname(): string };
let app: App;

const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(1000)));

/** Starts the app as if it had just been opened: what is stored stays, what was in memory is gone. */
async function openApp(initialUrl = "/planner") {
  app?.unmount();
  useKidsMode.setState({ on: false });
  app = renderRouter(
    {
      _layout: RootLayout,
      connect: ConnectScreen,
      "(tabs)/_layout": TabsLayout,
      ...Object.fromEntries(TABS.map((tab) => [`(tabs)/${tab}/index`, page(tab)])),
      "kids/_layout": KidsLayout,
      ...Object.fromEntries(["browse", "picks", "chores"].map((name) => [`kids/${name}`, page(`kids ${name}`)])),
    },
    { initialUrl },
  ) as unknown as App;
  await settle();
}

async function press(element: Parameters<typeof fireEvent.press>[0]) {
  fireEvent.press(element);
  await settle();
}

async function openPinSheet() {
  await press(screen.getAllByLabelText("Parent exit")[0]);
}

async function enterPin() {
  for (const digit of "1234") fireEvent.press(screen.getByLabelText(`Digit ${digit}`));
  await press(screen.getByText("Confirm"));
}

/** In the main app, with no Kids Mode left behind it for the back button to return to. */
async function expectOut() {
  expect(app.getPathname()).toBe("/planner");
  expect(router.canGoBack()).toBe(false);
  expect(useKidsMode.getState().on).toBe(false);
  expect(mockStored.has("KIDS_MODE")).toBe(false);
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
      act(() => router.push("/(tabs)/settings"));
      await settle();
    },
  ],
];

describe("Kids Mode across restarts", () => {
  beforeEach(() => {
    mockStored.clear();
    mockStored.set("SERVER_URL", "http://home").set("ACCESS_TOKEN", "token");
  });

  it("opens the main app when Kids Mode was off", async () => {
    await openApp();
    expect(app.getPathname()).toBe("/planner");
  });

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

    act(() => router.push("/(tabs)/settings"));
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

    fireEvent.changeText(screen.getByPlaceholderText(/^http/), "http://home");
    fireEvent.changeText(screen.getByPlaceholderText("Username"), "parent");
    fireEvent.changeText(screen.getByPlaceholderText("Password"), "wrong");
    await press(screen.getByText("Connect"));
    expect(app.getPathname()).toBe("/connect");
    expect(useKidsMode.getState().on).toBe(true);

    fireEvent.changeText(screen.getByPlaceholderText("Password"), "right");
    await press(screen.getByText("Connect"));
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
    fireEvent.changeText(screen.getByPlaceholderText(/^http/), "http://home");
    fireEvent.changeText(screen.getByPlaceholderText("Username"), "parent");
    fireEvent.changeText(screen.getByPlaceholderText("Password"), "right");
    await press(screen.getByText("Connect"));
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
    act(() => expect(listeners.reverse().some((onBack) => onBack())).toBe(true));
    expect(screen.getByText("Enter parent PIN")).toBeTruthy();
    expect(app.getPathname()).toBe("/kids/browse");
    listen.mockRestore();
  });

  it("keeps the splash screen up until Kids Mode is showing", async () => {
    const hide = jest.spyOn(SplashScreen, "hideAsync").mockImplementation(async () => {
      shownFirst.push(app.getPathname());
      return true;
    });
    const shownFirst: string[] = [];
    mockStored.set("KIDS_MODE", "1");
    await openApp();
    expect(shownFirst).toEqual(["/kids/browse"]);
    hide.mockRestore();
  });
});
