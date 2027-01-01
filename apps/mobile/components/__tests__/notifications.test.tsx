import React from "react";
import { Alert, AppState } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { apiClient } from "@/lib/api/client";
import { useNotifications } from "@/lib/hooks/use-notifications";
import NotificationsScreen from "../../app/notifications/index";
import { NotificationBell } from "../notification-bell";
import { NotificationChoices } from "../notification-choices";

const mockRouter = { push: jest.fn(), dismissTo: jest.fn() };
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useFocusEffect: (effect: () => void) => jest.requireActual<typeof import("react")>("react").useEffect(effect, [effect]),
}));
jest.mock("@/lib/api/client", () => ({ apiClient: { get: jest.fn(), post: jest.fn(), put: jest.fn() } }));
const api = apiClient as unknown as Record<"get" | "post" | "put", jest.Mock>;

const item = (changes = {}) => ({
  id: "n1",
  memberId: "alex",
  type: "chore_completed",
  title: 'Robin completed "Dishes"',
  body: null,
  linkHref: "/chores",
  sourceType: null,
  sourceId: null,
  readAt: null,
  createdAt: new Date(Date.now() - 5 * 60_000).toISOString(),
  ...changes,
});

async function open(element: React.ReactElement) {
  await render(element);
  await act(async () => {});
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(AppState, "addEventListener").mockReturnValue({ remove: jest.fn() } as never);
  useNotifications.getState().forget();
  api.get.mockResolvedValue({ data: [item(), item({ id: "n2", title: "Backup failed", linkHref: "/settings#backups" })], error: null });
  api.post.mockResolvedValue({ data: {}, error: null });
});

describe("the bell", () => {
  it("says when something is unread", async () => {
    await open(<NotificationBell />);
    expect(screen.getByTestId("unread-dot")).toBeTruthy();
    await act(() => useNotifications.getState().markAllRead());
    expect(screen.queryByTestId("unread-dot")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Notifications"));
    expect(mockRouter.push).toHaveBeenCalledWith("/notifications");
  });
});

describe("the list", () => {
  it("marks one as read and opens its screen, if the app has it", async () => {
    await open(<NotificationsScreen />);
    expect(screen.getAllByText("5 min ago")).toHaveLength(2);
    await fireEvent.press(screen.getByLabelText('Unread. Robin completed "Dishes"'));
    expect(api.post).toHaveBeenCalledWith("/notifications/{id}/read", { path: { id: "n1" } });
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/(tabs)/chores");
    await fireEvent.press(screen.getByLabelText("Unread. Backup failed"));
    expect(mockRouter.dismissTo).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Mark all read")).toBeNull();
  });

  it("doesn't let a slow answer bring back what was just read", async () => {
    await open(<NotificationsScreen />);
    let answer!: (value: unknown) => void;
    api.get.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    void useNotifications.getState().load();
    await act(async () => {});
    await fireEvent.press(screen.getByText("Mark all read"));
    await act(async () => answer({ data: [item()], error: null }));
    expect(screen.queryByText("Mark all read")).toBeNull();
  });

  it("waits for a read to be saved before it asks again", async () => {
    await open(<NotificationsScreen />);
    let save!: (value: unknown) => void;
    api.post.mockReturnValueOnce(new Promise((resolve) => (save = resolve)));
    await fireEvent.press(screen.getByText("Mark all read"));
    api.get.mockClear();
    void useNotifications.getState().load();
    await act(async () => {});
    expect(api.get).not.toHaveBeenCalled();
    await act(async () => save({ data: {}, error: null }));
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it("says so when it can't load", async () => {
    api.get.mockRejectedValueOnce(new Error("offline"));
    await open(<NotificationsScreen />);
    expect(screen.getByText("The notifications couldn't be loaded. Try again later.")).toBeTruthy();
    await fireEvent.press(screen.getByText("Try again"));
    await act(async () => {});
    expect(screen.getByText("Backup failed")).toBeTruthy();
  });
});

describe("the choices", () => {
  const choice = { type: "task_due", label: "Due tasks", description: "When a task is due", enabled: true };

  it("save, and go back when that fails", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    api.get.mockResolvedValue({ data: [choice], error: null });
    api.put.mockResolvedValueOnce({ data: [{ ...choice, enabled: false }], error: null });
    await open(<NotificationChoices />);
    const toggle = async (on: boolean) => {
      await fireEvent(screen.getByLabelText("Due tasks"), "valueChange", on);
      await act(async () => {});
    };
    await toggle(false);
    expect(api.put).toHaveBeenCalledWith("/notifications/preferences", { body: { type: "task_due", enabled: false } });
    expect(screen.getByLabelText("Due tasks").props.value).toBe(false);
    api.put.mockRejectedValueOnce(new Error("offline"));
    await toggle(true);
    expect(screen.getByLabelText("Due tasks").props.value).toBe(false);
    expect(alert).toHaveBeenCalled();
  });

  it("show nothing on an older server", async () => {
    api.get.mockResolvedValue({ data: null, error: { code: "NOT_FOUND", message: "" } });
    await open(<NotificationChoices />);
    expect(screen.queryByText("Notifications")).toBeNull();
  });
});
