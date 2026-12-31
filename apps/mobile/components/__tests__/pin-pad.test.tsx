import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { apiClient } from "@/lib/api/client";
import { PinExitSheet } from "../pin-exit-sheet";
import { PinPad } from "../pin-pad";

const mockResetTo = jest.fn();
jest.mock("@/lib/hooks/use-reset-to", () => ({ useResetTo: () => mockResetTo }));
jest.mock("@/lib/api/client", () => ({ apiClient: { post: jest.fn() } }));
const post = apiClient.post as unknown as jest.Mock;

const enter = async (pin: string) => {
  for (const digit of pin) await fireEvent.press(screen.getByLabelText(`Digit ${digit}`));
};
const confirm = () => act(async () => fireEvent.press(screen.getByRole("button", { name: "Confirm" })));

describe("PinPad", () => {
  it("has three keys to a row, and no blank button", async () => {
    await render(<PinPad onSubmit={jest.fn()} />);
    const labels = screen.getAllByRole("button").map((button) => button.props.accessibilityLabel);
    const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((digit) => `Digit ${digit}`);
    expect(labels).toEqual([...digits, "Backspace", undefined]); // the last one is Confirm
    expect(screen.getAllByTestId("keypad-row").map((row) => row.children.length)).toEqual([3, 3, 3, 3]);
  });

  it.each(["1234", "12345", "123456"])("submits the whole PIN %s, once, on Confirm", async (pin) => {
    const onSubmit = jest.fn(async () => null);
    await render(<PinPad onSubmit={onSubmit} />);
    await enter(pin);
    expect(onSubmit).not.toHaveBeenCalled();
    await confirm();
    expect(onSubmit.mock.calls).toEqual([[pin]]);
  });

  it("does nothing on Confirm with fewer than 4 digits, and ignores a 7th digit", async () => {
    const onSubmit = jest.fn(async () => null);
    await render(<PinPad onSubmit={onSubmit} />);
    await enter("123");
    await confirm();
    expect(onSubmit).not.toHaveBeenCalled();
    await enter("4567");
    await confirm();
    expect(onSubmit.mock.calls).toEqual([["123456"]]);
  });

  it("starts empty again after each problem, and still works after a lost connection", async () => {
    const onSubmit = jest
      .fn()
      .mockResolvedValueOnce("Incorrect PIN")
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce("Not enough balance");
    await render(<PinPad onSubmit={onSubmit} />);
    for (const message of ["Incorrect PIN", "Can't reach the server. Try again.", "Not enough balance"]) {
      await enter("12345");
      expect(screen.queryByText(message)).toBeNull();
      await confirm();
      expect(screen.getByText(message)).toBeTruthy();
      expect(screen.getByLabelText("0 digits entered")).toBeTruthy();
    }
    expect(onSubmit).toHaveBeenCalledTimes(3);
  });

  it("takes no digits while locked", async () => {
    const onSubmit = jest.fn(async () => null);
    await render(<PinPad onSubmit={onSubmit} locked lockedMessage="Try again in 30s" />);
    await enter("1234");
    await confirm();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("Try again in 30s")).toBeTruthy();
  });
});

describe("PinExitSheet", () => {
  const tryPin = async () => {
    await enter("123456");
    await confirm();
  };

  it("leaves Kids Mode with the right PIN", async () => {
    post.mockResolvedValueOnce({ data: { valid: true }, error: null });
    const onClose = jest.fn();
    await render(<PinExitSheet visible onClose={onClose} />);
    await tryPin();
    expect(post).toHaveBeenLastCalledWith("/auth/verify-pin", { body: { pin: "123456" } });
    expect(onClose).toHaveBeenCalled();
    expect(mockResetTo).toHaveBeenCalledWith("(tabs)");
  });

  it("locks after three wrong PINs, but not for other problems", async () => {
    mockResetTo.mockClear();
    await render(<PinExitSheet visible onClose={jest.fn()} />);
    for (let i = 0; i < 3; i++) {
      post.mockResolvedValueOnce({ data: null, error: { code: "UNAUTHORIZED", message: "Sign in again" } });
      await tryPin();
      expect(screen.getByText("The app is signed out, so the PIN can't be checked.")).toBeTruthy();
    }
    for (let i = 0; i < 3; i++) {
      expect(screen.queryByText(/Try again in/)).toBeNull();
      post.mockResolvedValueOnce({ data: { valid: false }, error: null });
      await tryPin();
    }
    expect(screen.getByText(/Try again in/)).toBeTruthy();
    expect(mockResetTo).not.toHaveBeenCalled();
  });
});
