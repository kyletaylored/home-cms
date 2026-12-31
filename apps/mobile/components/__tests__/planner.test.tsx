import { act, render, screen, within } from "@testing-library/react-native";
import PlannerScreen from "@/app/(tabs)/planner/index";

let mockFocus: () => void;
const mockRefetch = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn() }),
  useFocusEffect: (effect: () => void) => {
    mockFocus = effect;
    jest.requireActual<typeof import("react")>("react").useEffect(effect, [effect]);
  },
}));
jest.mock("@/lib/household-dates", () => ({ useHouseholdDates: () => ({ today: "2026-12-30", weekStart: "2026-12-28" }) }));
jest.mock("@/lib/hooks/use-image-url", () => ({ useImageUrl: () => null }));
jest.mock("@/lib/api/client", () => ({ apiClient: { get: jest.fn().mockResolvedValue({ data: [] }) }, ApiOfflineError: class extends Error {} }));
jest.mock("@/lib/hooks/use-api", () => ({
  useApi: () => ({
    data: { id: "p", entries: [{ id: "e", dayOfWeek: 2, recipe: { id: "r", name: "Tacos", cuisine: null, imageUrl: null } }, { id: "l", dayOfWeek: 5, entryKind: "leftovers", leftoverSourceRecipeName: "Tacos", recipe: null }] },
    loading: false,
    offline: false,
    cacheAgeMs: null,
    refetch: mockRefetch,
  }),
}));

describe("planner", () => {
  it("shows each day's date, over the new year too, and marks today", async () => {
    await render(<PlannerScreen />);
    const day = (label: string) => within(screen.getByTestId(`day-${label}`));
    expect(day("Mon").getByText("28")).toBeTruthy();
    expect(day("Fri").getByText("1")).toBeTruthy();
    expect(day("Wed").getByText("Today")).toBeTruthy();
    expect(screen.getAllByText("Today")).toHaveLength(1);
    expect(day("Wed").getByText("Tacos")).toBeTruthy();
    expect(day("Sat").getByText("Leftovers")).toBeTruthy();
    expect(day("Thu").getByText("Nothing planned")).toBeTruthy();
    expect(await screen.findByLabelText("Add a meal for Thu")).toBeTruthy();
  });

  it("loads the plan again when someone comes back to it", async () => {
    await render(<PlannerScreen />);
    await act(async () => {});
    expect(mockRefetch).not.toHaveBeenCalled();
    await act(async () => mockFocus());
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });
});
