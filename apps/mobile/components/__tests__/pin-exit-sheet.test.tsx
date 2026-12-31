import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { apiClient } from "@/lib/api/client";
import { PinExitSheet } from "../pin-exit-sheet";

jest.mock("@/lib/hooks/use-reset-to", () => ({ useResetTo: () => jest.fn() }));
jest.mock("@/lib/api/client", () => ({ apiClient: { post: jest.fn() } }));

const post = apiClient.post as jest.Mock;

async function enterPin() {
  for (const digit of "1234") await fireEvent.press(screen.getByLabelText(`Digit ${digit}`));
  await act(async () => {
    await fireEvent.press(screen.getByText("Confirm"));
  });
}

describe("PinExitSheet", () => {
  it.each([
    ["PIN_LOCKED", "Too many incorrect PIN attempts. Try again later."],
    ["UNAUTHORIZED", "The app is signed out, so the PIN can't be checked."],
    ["INTERNAL", "The PIN couldn't be checked. Try again."],
  ])("words a %s error itself, without the server's text", async (code, shown) => {
    post.mockResolvedValue({ data: null, error: { code, message: "SQLITE_ERROR at /app/data" } });
    await render(<PinExitSheet visible onClose={jest.fn()} />);
    await enterPin();
    expect(screen.getByText(shown)).toBeTruthy();
    expect(screen.queryByText(/SQLITE_ERROR/)).toBeNull();
  });
});
