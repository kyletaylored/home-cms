import React from "react";
import { Alert, AppState } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { screenApprovalUrl } from "@home-cms/shared";
import { apiClient, ApiOfflineError } from "@/lib/api/client";
import { useSignedIn } from "@/lib/hooks/use-signed-in";
import ScreensScreen from "../../app/screens/index";

jest.mock("expo-router", () => ({
  useFocusEffect: (effect: () => void) => jest.requireActual<typeof import("react")>("react").useEffect(effect, [effect]),
}));
const mockAskPermission = jest.fn();
let mockGranted = true;
let mockScan: ((event: { data: string }) => void) | null = null;
jest.mock("expo-camera", () => ({
  CameraView: ({ onBarcodeScanned }: { onBarcodeScanned: typeof mockScan }) => {
    mockScan = onBarcodeScanned;
    return null;
  },
  useCameraPermissions: () => [{ granted: mockGranted }, mockAskPermission],
}));
jest.mock("@/lib/household-dates", () => ({ loadTimeZone: async () => "UTC" }));
jest.mock("@/lib/api/client", () => ({
  ...jest.requireActual("@/lib/api/client"),
  apiClient: { get: jest.fn(), post: jest.fn(), delete: jest.fn() },
}));
const api = apiClient as unknown as Record<"get" | "post" | "delete", jest.Mock>;

const device = (changes = {}) => ({
  id: "d1",
  name: "Hall tablet",
  addedByMemberId: null,
  addedByName: null,
  lastSeenAt: "2026-07-15T18:30:00.000Z" as string | null,
  createdAt: "2026-07-01T00:00:00.000Z",
  status: "paired",
  pendingExpiresAt: null,
  ...changes,
});
const refused = (code: string) => ({ data: null, error: { code, message: "" } });

let devices: ReturnType<typeof device>[];
let lookup: unknown;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(AppState, "addEventListener").mockReturnValue({ remove: jest.fn() } as never);
  useSignedIn.setState({ serverUrl: "http://192.168.1.50:4663" });
  mockGranted = true;
  devices = [device()];
  lookup = { data: { code: "K7P2QF", deviceLabel: "Android tablet", expiresAt: "2026-07-15T18:40:00.000Z" }, error: null };
  api.get.mockImplementation(async (path: string) => (path === "/devices" ? { data: devices, error: null } : lookup));
});

async function open() {
  await render(<ScreensScreen />);
  await act(async () => {});
}
async function press(label: string) {
  await fireEvent.press(screen.getByText(label));
  await act(async () => {});
}
async function type(code: string) {
  await fireEvent.changeText(screen.getByLabelText("Code on the tablet"), code);
  await press("Next");
}

it("scans a tablet's code, and approves it with a name", async () => {
  await open();
  expect(screen.getByText("http://192.168.1.50:4663/pair")).toBeTruthy();
  await press("Scan the code");
  const event = { data: screenApprovalUrl("http://192.168.1.50:4663", "K7P2QF") };
  // The camera reports a code again and again until it closes.
  await act(async () => {
    mockScan!(event);
    mockScan!(event);
  });
  expect(api.get.mock.calls.filter(([path]) => path === "/devices/requests/{code}")).toEqual([
    ["/devices/requests/{code}", { path: { code: "K7P2QF" } }],
  ]);
  expect(screen.getByText("K7P-2QF")).toBeTruthy();
  expect(screen.getByText("Android tablet")).toBeTruthy();

  await press("Set up this screen");
  expect(screen.getByText("Enter a name.")).toBeTruthy();
  expect(api.post).not.toHaveBeenCalled();

  await fireEvent.changeText(screen.getByLabelText("Screen name"), " Kitchen ");
  api.post.mockResolvedValueOnce({ data: device({ id: "d2" }), error: null });
  devices = [device({ id: "d2", name: "Kitchen", status: "pending", lastSeenAt: null }), device()];
  await press("Set up this screen");
  expect(api.post).toHaveBeenCalledWith("/devices/requests/{code}/approve", {
    path: { code: "K7P2QF" },
    body: { name: "Kitchen" },
  });
  expect(screen.getByText("Waiting for the tablet")).toBeTruthy();
  expect(screen.getByText("Scan the code")).toBeTruthy();
});

it("says when the tablet has opened Home, and then stops asking", async () => {
  jest.useFakeTimers();
  try {
    devices = [device({ status: "pending", lastSeenAt: null })];
    await open();
    devices = [device()];
    await act(async () => void (await jest.advanceTimersByTimeAsync(3000)));
    expect(screen.getByText(/^Last used Jul 15/)).toBeTruthy();
    const asked = api.get.mock.calls.length;
    await act(async () => void (await jest.advanceTimersByTimeAsync(9000)));
    expect(api.get.mock.calls.length).toBe(asked);
  } finally {
    jest.useRealTimers();
  }
});

it("takes a typed code, and explains one that doesn't work", async () => {
  await open();
  await type("http://example.com");
  expect(screen.getByText(/isn't a code from a tablet/)).toBeTruthy();
  lookup = refused("NOT_FOUND");
  await type("k7p-2qf");
  expect(api.get).toHaveBeenLastCalledWith("/devices/requests/{code}", { path: { code: "K7P2QF" } });
  expect(screen.getByText(/No tablet is waiting with this code/)).toBeTruthy();
});

it("goes back to the start when the code expires before it is approved", async () => {
  await open();
  await type("K7P2QF");
  await fireEvent.changeText(screen.getByLabelText("Screen name"), "Kitchen");
  api.post.mockResolvedValueOnce(refused("NOT_FOUND"));
  await press("Set up this screen");
  expect(screen.getByText("The code has expired. Show a new one on the tablet.")).toBeTruthy();
  expect(screen.getByText("Scan the code")).toBeTruthy();
});

it("says it may have worked when the answer to an approval is lost", async () => {
  await open();
  await type("K7P2QF");
  await fireEvent.changeText(screen.getByLabelText("Screen name"), "Kitchen");
  api.post.mockRejectedValueOnce(new ApiOfflineError("Timed out", "timeout"));
  await press("Set up this screen");
  expect(screen.getByText(/may still have worked/)).toBeTruthy();
  // It had, so the server knows no such request any more.
  api.post.mockResolvedValueOnce(refused("NOT_FOUND"));
  await press("Set up this screen");
  expect(screen.getByText(/may still have worked/)).toBeTruthy();
});

it("says when the server is too old", async () => {
  await open();
  api.get.mockRejectedValueOnce(new ApiOfflineError("Not JSON", "bad-answer"));
  await type("K7P2QF");
  expect(screen.getByText(/Update Home CMS/)).toBeTruthy();
});

it("waits for a slow answer before it asks again", async () => {
  jest.useFakeTimers();
  try {
    devices = [device({ status: "pending", lastSeenAt: null })];
    await open();
    let answer!: (value: unknown) => void;
    api.get.mockClear();
    api.get.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    await act(async () => void (await jest.advanceTimersByTimeAsync(10_000)));
    expect(api.get).toHaveBeenCalledTimes(1);
    await act(async () => answer({ data: [device()], error: null }));
    expect(screen.getByText(/^Last used Jul 15/)).toBeTruthy();
  } finally {
    jest.useRealTimers();
  }
});

it("offers typing when it may not use the camera", async () => {
  mockGranted = false;
  mockAskPermission.mockResolvedValue({ granted: false });
  await open();
  await press("Scan the code");
  expect(screen.getByText("The app may not use the camera. Type the code instead.")).toBeTruthy();
});

it("removes a screen after asking", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  api.delete.mockResolvedValue({ data: {}, error: null });
  await open();
  await fireEvent.press(screen.getByLabelText("Remove Hall tablet"));
  expect(api.delete).not.toHaveBeenCalled();
  devices = [];
  await act(async () => alert.mock.calls[0]![2]!.find((button) => button.text === "Remove")!.onPress!());
  expect(api.delete).toHaveBeenCalledWith("/devices/{id}", { path: { id: "d1" } });
  expect(screen.queryByText("Hall tablet")).toBeNull();
});

it("tells someone who may not do this, and doesn't offer it", async () => {
  api.get.mockResolvedValue(refused("FORBIDDEN"));
  await open();
  expect(screen.getByText("Only a family manager or an admin can set up kitchen screens.")).toBeTruthy();
  expect(screen.queryByText("Scan the code")).toBeNull();
});
