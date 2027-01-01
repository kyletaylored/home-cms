import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { apiClient } from "@/lib/api/client";
import { useChildLogin } from "@/lib/hooks/use-child-login";
import { KidsTabs } from "@/components/kids-tabs";
import KidsListsScreen from "../../app/kids/lists";

jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/lib/api/client", () => ({
  apiClient: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
const api = apiClient as unknown as Record<"get" | "post" | "patch" | "delete", jest.Mock>;

const item = (id: string, label: string, addedByMemberId: string) => ({ id, listId: "l1", label, checked: 0, addedByMemberId });
const ok = { data: {}, error: null };

async function open() {
  await render(<KidsListsScreen />);
  await act(async () => {});
}
async function press(element: Parameters<typeof fireEvent.press>[0]) {
  await fireEvent.press(element);
  await act(async () => {});
}

beforeEach(() => {
  useChildLogin.setState({ member: { id: "robin", name: "Robin" } });
  api.get.mockResolvedValue({
    data: [{ id: "l1", name: "Groceries", items: [item("1", "Milk", "parent"), item("2", "Shampoo", "robin")] }],
    error: null,
  });
  for (const method of ["post", "patch", "delete"] as const) api[method].mockReset().mockResolvedValue(ok);
});

describe("a child's lists", () => {
  it("adds, ticks, and removes only what they added", async () => {
    await open();
    await fireEvent.changeText(screen.getByPlaceholderText("Add to Groceries"), " Socks ");
    await press(screen.getByText("Add"));
    expect(api.post).toHaveBeenCalledWith("/lists/{id}/items", { path: { id: "l1" }, body: { label: "Socks" } });
    expect(screen.getByPlaceholderText("Add to Groceries").props.value).toBe("");

    await press(screen.getByLabelText("Milk"));
    expect(api.patch).toHaveBeenCalledWith("/lists/{id}/items/{itemId}", { path: { id: "l1", itemId: "1" }, body: { checked: 1 } });

    expect(screen.queryByLabelText("Remove Milk")).toBeNull();
    await press(screen.getByLabelText("Remove Shampoo"));
    expect(api.delete).toHaveBeenCalledWith("/lists/{id}/items/{itemId}", { path: { id: "l1", itemId: "2" } });
  });

  it("says so, and keeps the text, when something can't be added", async () => {
    api.post.mockRejectedValue(new Error("offline"));
    await open();
    await fireEvent.changeText(screen.getByPlaceholderText("Add to Groceries"), "Socks");
    await press(screen.getByText("Add"));
    expect(screen.getByText(/may not have been added/)).toBeTruthy();
    expect(screen.getByPlaceholderText("Add to Groceries").props.value).toBe("Socks");
  });

  it("are only offered on a child's own login", async () => {
    const { rerender } = await render(<KidsTabs current="browse" />);
    expect(screen.getByText("Lists")).toBeTruthy();
    await act(() => useChildLogin.setState({ member: null }));
    await rerender(<KidsTabs current="browse" />);
    expect(screen.queryByText("Lists")).toBeNull();
  });
});
