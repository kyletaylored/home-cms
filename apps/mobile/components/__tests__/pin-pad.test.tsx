import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { PinPad } from "../pin-pad";

const enter = (pin: string) => {
  for (const digit of pin) fireEvent.press(screen.getByLabelText(`Digit ${digit}`));
};
const confirm = () => fireEvent.press(screen.getByRole("button", { name: "Confirm" }));

describe("PinPad", () => {
  it.each(["1234", "12345", "123456"])("submits the whole PIN %s, once, on Confirm", (pin) => {
    const onSubmit = jest.fn();
    render(<PinPad onSubmit={onSubmit} wrongTries={0} />);
    enter(pin);
    expect(onSubmit).not.toHaveBeenCalled();
    confirm();
    expect(onSubmit.mock.calls).toEqual([[pin]]);
  });

  it("does nothing on Confirm with fewer than 4 digits, and ignores a 7th digit", () => {
    const onSubmit = jest.fn();
    render(<PinPad onSubmit={onSubmit} wrongTries={0} />);
    enter("123");
    confirm();
    expect(onSubmit).not.toHaveBeenCalled();
    enter("4567");
    confirm();
    expect(onSubmit.mock.calls).toEqual([["123456"]]);
  });

  it("starts empty again after each try", () => {
    const onSubmit = jest.fn();
    const { rerender } = render(<PinPad onSubmit={onSubmit} wrongTries={0} />);
    for (const [tries, pin] of ["1111", "22222", "333333"].entries()) {
      enter(pin);
      confirm();
      expect(onSubmit).toHaveBeenLastCalledWith(pin);
      rerender(<PinPad onSubmit={onSubmit} wrongTries={tries + 1} />);
      expect(screen.getByLabelText("0 digits entered")).toBeTruthy();
      expect(screen.getByText("Incorrect PIN, try again")).toBeTruthy();
    }
  });

  it("takes no digits while locked", () => {
    const onSubmit = jest.fn();
    render(<PinPad onSubmit={onSubmit} wrongTries={3} locked lockedMessage="Try again in 30s" />);
    enter("1234");
    confirm();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("Try again in 30s")).toBeTruthy();
  });
});
