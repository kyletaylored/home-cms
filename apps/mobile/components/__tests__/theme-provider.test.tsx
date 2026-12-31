import { Text } from "react-native";
import { act, render, screen } from "@testing-library/react-native";
import { DEFAULT_THEME, memberDotColor, THEME, themeColors, type ThemeSettings } from "@home-cms/shared";
import { apiClient } from "@/lib/api/client";
import { cacheTheme, getCachedTheme } from "@/lib/cache/local-cache";
import { useThemeSettings } from "@/lib/hooks/use-theme-settings";
import { ThemeProvider, themeVariables, useTheme } from "../theme-provider";

let mockDevice: "light" | "dark" | null = null;
jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({ __esModule: true, default: () => mockDevice }));
jest.mock("@/lib/api/client", () => ({ apiClient: { get: jest.fn() } }));
jest.mock("@/lib/cache/local-cache", () => ({ cacheTheme: jest.fn(async () => {}), getCachedTheme: jest.fn(async () => null) }));

const get = apiClient.get as jest.Mock;
const HARBOR: ThemeSettings = { surface: "cool", accent: "#1f4e8c", corners: "round", mode: "light" };
const household = (theme?: unknown) => ({ data: { timeZone: "UTC", currency: "USD", theme }, error: null });
const store = () => useThemeSettings.getState();

beforeEach(() => {
  jest.clearAllMocks();
  useThemeSettings.setState({ settings: DEFAULT_THEME });
});

function Shown() {
  const { mode, colors } = useTheme();
  return <Text>{`${mode} ${colors.primary}`}</Text>;
}

describe("the household's theme", () => {
  it("comes from the server and is kept for the next start", async () => {
    get.mockResolvedValue(household(HARBOR));
    await store().refresh();
    expect(store().settings).toEqual(HARBOR);
    expect(cacheTheme).toHaveBeenCalledWith(HARBOR);
  });

  it("opens with the last one", async () => {
    (getCachedTheme as jest.Mock).mockResolvedValueOnce(HARBOR);
    await store().restore();
    expect(store().settings).toEqual(HARBOR);
  });

  it("stays when the server can't be reached or refuses", async () => {
    useThemeSettings.setState({ settings: HARBOR });
    get.mockRejectedValueOnce(new Error("offline"));
    await store().refresh();
    get.mockResolvedValueOnce({ data: null, error: { code: "UNAUTHORIZED", message: "" } });
    await store().refresh();
    expect(store().settings).toEqual(HARBOR);
  });

  it.each([
    ["an older server gives none", undefined],
    ["it has a choice this app doesn't know", { ...HARBOR, surface: "sunset" }],
  ])("is the standard one when %s", async (_name, theme) => {
    useThemeSettings.setState({ settings: HARBOR });
    get.mockResolvedValue(household(theme));
    await store().refresh();
    expect(store().settings).toEqual(DEFAULT_THEME);
  });

  it("doesn't come back from an answer that arrives after disconnecting", async () => {
    let answer!: (value: unknown) => void;
    get.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const refreshing = store().refresh();
    await store().forget();
    answer(household(HARBOR));
    await refreshing;
    expect(store().settings).toEqual(DEFAULT_THEME);
    expect(cacheTheme).toHaveBeenLastCalledWith(null);
  });
});

describe("ThemeProvider", () => {
  it("redraws in a new theme", async () => {
    await render(<ThemeProvider><Shown /></ThemeProvider>);
    expect(screen.getByText(`light ${THEME.light.primary}`)).toBeTruthy();
    await act(() => useThemeSettings.setState({ settings: { ...HARBOR, mode: "dark" } }));
    expect(screen.getByText(`dark ${themeColors(HARBOR, "dark").primary}`)).toBeTruthy();
  });

  it.each([
    ["auto", "dark", "dark"],
    ["auto", null, "light"],
    ["light", "dark", "light"],
  ] as const)("with %s on a device set to %s is %s", async (mode, device, expected) => {
    mockDevice = device;
    useThemeSettings.setState({ settings: { ...HARBOR, mode } });
    await render(<ThemeProvider><Shown /></ThemeProvider>);
    expect(screen.getByText(`${expected} ${themeColors(HARBOR, expected).primary}`)).toBeTruthy();
  });

  it("gives every colour in a form React Native can read", () => {
    for (const mode of ["light", "dark"] as const) {
      const colors = Object.entries(themeVariables(HARBOR, mode)).filter(([name]) => !name.startsWith("--radius"));
      expect(colors.filter(([, color]) => !/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(color))).toEqual([]);
    }
    expect(themeVariables(DEFAULT_THEME, "light")["--border"]).toBe("#1e1a1542");
  });

  it("sets corners and a see-through backdrop", () => {
    expect(themeVariables(HARBOR, "light")).toMatchObject({ "--radius-card": "20px", "--radius-tag": "8px" });
    for (const mode of ["light", "dark"] as const) expect(themeVariables(HARBOR, mode)["--scrim"]).toMatch(/^#[0-9a-f]{8}$/);
  });
});

it("member dots are brighter on a dark page", () => {
  expect(memberDotColor("#1d5bbf", "light")).toBe("#1d5bbf");
  expect(memberDotColor("#1d5bbf", "dark")).toBe("#2e92ff");
});
